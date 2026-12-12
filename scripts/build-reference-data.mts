/**
 * Builds the Reference Data snapshot (data/reference-data.json) from CMS files in data/raw/.
 *
 *   pnpm reference-data
 *
 * The CMS files contain CPT codes, which the AMA licenses. Whoever runs this must have
 * obtained the files themselves, accepting the licence where CMS asks for it. Neither the
 * raw files nor the snapshot is ever committed (docs/adr/0002).
 *
 * Expected in data/raw/ (any missing kind is skipped and reported):
 *   - PFS Relative Value File zip, e.g. rvu26d.zip           -> Medicare rates
 *   - NCCI practitioner MUE table zip                        -> units limits
 *   - NCCI practitioner PTP edit zips (f1..f4), licence-gated -> coding pairs
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const RAW = path.join(process.cwd(), "data", "raw");
const OUT = path.join(process.cwd(), "data", "reference-data.json");
const MAX_BUFFER = 512 * 1024 * 1024;

/** RFC 4180 parser: quoted fields may contain commas, quotes and line breaks. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let isQuoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (isQuoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') isQuoted = false;
      else field += char;
    } else if (char === '"') isQuoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length > 0) rows.push([...row, field]);
  return rows;
}

const zipEntries = (zip: string): string[] =>
  execFileSync("unzip", ["-Z1", zip], { encoding: "utf8" }).split("\n").filter(Boolean);

const readEntry = (zip: string, entry: string): string =>
  execFileSync("unzip", ["-p", zip, entry], { encoding: "latin1", maxBuffer: MAX_BUFFER });

const rawZips = (): string[] =>
  readdirSync(RAW)
    .filter((name) => name.toLowerCase().endsWith(".zip"))
    .map((name) => path.join(RAW, name));

const findZip = (zips: readonly string[], hasEntry: (entry: string) => boolean) =>
  zips.flatMap((zip) => {
    const entry = zipEntries(zip).find(hasEntry);
    return entry ? [{ zip, entry }] : [];
  });

const headerIndex = (rows: readonly string[][], firstCell: RegExp): number => {
  const index = rows.findIndex((row) => firstCell.test((row[0] ?? "").replace(/\s+/g, " ").trim()));
  if (index < 0) throw new Error("Could not find the header row; the CMS layout may have changed.");
  return index;
};

/** National unadjusted rate per unit: total RVUs times the conversion factor, for active global-service rows. */
function buildRates(zips: readonly string[]) {
  const [found] = findZip(zips, (entry) => /^PPRRVU.*nonQPP\.csv$/i.test(path.basename(entry)));
  if (!found) return undefined;
  const rows = parseCsv(readEntry(found.zip, found.entry));
  const start = headerIndex(rows, /^HCPCS$/i);

  const rates: Record<string, number> = {};
  for (const row of rows.slice(start + 1)) {
    const [code, modifier, , status, , , , nonFacilityNa, , , , nonFacilityTotal, facilityTotal] = row;
    const conversionFactor = Number(row[25]);
    if (!code || modifier?.trim() || status?.trim() !== "A" || !(conversionFactor > 0)) continue;
    // Where CMS marks the office setting Not Applicable, the facility figure is the only real one.
    const totalRvu = Number(nonFacilityNa?.trim() === "NA" ? facilityTotal : nonFacilityTotal);
    if (totalRvu > 0) rates[code.trim()] = Math.round(totalRvu * conversionFactor * 100);
  }
  return { rates, source: `${path.basename(found.zip)} / ${path.basename(found.entry)}` };
}

/** Units limits. Adjudication indicator 1 applies per claim line; 2 and 3 apply per date of service. */
function buildUnitLimits(zips: readonly string[]) {
  const [found] = findZip(zips, (entry) => /MUE.*Practitioner.*\.csv$/i.test(path.basename(entry)));
  if (!found) return undefined;
  const rows = parseCsv(readEntry(found.zip, found.entry));
  const start = headerIndex(rows, /^HCPCS\/? ?CPT Code$/i);

  const unitLimits: Record<string, { maxUnits: number; basis: "line" | "date" }> = {};
  for (const [code, value, indicator] of rows.slice(start + 1)) {
    const maxUnits = Number(value);
    if (!code?.trim() || !Number.isInteger(maxUnits) || maxUnits <= 0) continue;
    unitLimits[code.trim()] = { maxUnits, basis: indicator?.trim().startsWith("1") ? "line" : "date" };
  }
  return { unitLimits, source: `${path.basename(found.zip)} / ${path.basename(found.entry)}` };
}

const isoDate = (yyyymmdd: string): string | undefined =>
  /^\d{8}$/.test(yyyymmdd) ? `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6)}` : undefined;

/** Correct-coding pairs: column one, column two, effective date, deletion date, modifier indicator. */
function buildCodingPairs(zips: readonly string[]) {
  const found = findZip(zips, (entry) => /ccipra.*\.(txt|csv)$/i.test(path.basename(entry)));
  if (found.length === 0) return undefined;

  const pairs: string[][] = [];
  for (const { zip, entry } of found) {
    const text = readEntry(zip, entry);
    const rows = entry.toLowerCase().endsWith(".csv") ? parseCsv(text) : text.split(/\r?\n/).map((line) => line.split("\t"));
    for (const row of rows) {
      const [columnOne, columnTwo, , effective, deletion, indicator] = row.map((cell) => cell?.trim() ?? "");
      const effectiveDate = isoDate(effective);
      if (!effectiveDate || !/^[0-9A-Z]{5}$/.test(columnOne) || !/^[0-9A-Z]{5}$/.test(columnTwo)) continue;
      // Compact rows keep the snapshot small: [one, two, effective, deletion or "", indicator].
      pairs.push([columnOne, columnTwo, effectiveDate, isoDate(deletion) ?? "", indicator]);
    }
  }
  return { pairs, source: found.map(({ zip }) => path.basename(zip)).join(", ") };
}

function main(): void {
  const zips = rawZips();
  if (zips.length === 0) throw new Error(`No zip files in ${RAW}. See the header of this script.`);

  const rates = buildRates(zips);
  const unitLimits = buildUnitLimits(zips);
  const codingPairs = buildCodingPairs(zips);

  const snapshot = {
    builtAt: new Date().toISOString().slice(0, 10),
    sources: { rates: rates?.source ?? null, unitLimits: unitLimits?.source ?? null, codingPairs: codingPairs?.source ?? null },
    medicareRatesCents: rates?.rates ?? null,
    unitLimits: unitLimits?.unitLimits ?? null,
    codingPairs: codingPairs?.pairs ?? null,
  };
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(snapshot));

  const count = (value: object | null | undefined) => (value ? Object.keys(value).length : 0);
  console.log(`Rates:        ${rates ? `${count(rates.rates)} codes from ${rates.source}` : "MISSING (no PFS Relative Value zip)"}`);
  console.log(`Units limits: ${unitLimits ? `${count(unitLimits.unitLimits)} codes from ${unitLimits.source}` : "MISSING (no practitioner MUE zip)"}`);
  console.log(`Coding pairs: ${codingPairs ? `${codingPairs.pairs.length} pairs from ${codingPairs.source}` : "MISSING (no practitioner PTP zips; these are licence-gated)"}`);
  console.log(`Wrote ${OUT}`);
}

main();
