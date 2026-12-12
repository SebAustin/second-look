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
 *   - NCCI practitioner PTP edit files (f1..f4), licence-gated, zipped or unzipped -> coding pairs
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const RAW = path.join(process.cwd(), "data", "raw");
const OUT = path.join(process.cwd(), "data", "reference-data.json");
const PAIRS_OUT = path.join(process.cwd(), "data", "coding-pairs.txt");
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

/** Pairs deleted before this date are dropped: Bills that old are out of scope and the table is large. */
const OLDEST_SERVICE_DATE = "2023-01-01";

/** Tab-separated practitioner PTP files, whether still zipped or already unzipped into data/raw/. */
function ptpTexts(zips: readonly string[]): { name: string; text: string }[] {
  const isPtp = (name: string) => /ccipra.*\.txt$/i.test(path.basename(name));
  const zipped = findZip(zips, isPtp).map(({ zip, entry }) => ({ name: path.basename(zip), text: readEntry(zip, entry) }));
  const unzipped = readdirSync(RAW, { recursive: true, encoding: "utf8" })
    .filter(isPtp)
    .map((relative) => ({ name: path.basename(relative), text: readFileSync(path.join(RAW, relative), "latin1") }));
  return [...zipped, ...unzipped];
}

/**
 * Correct-coding pairs, grouped by column-one code, one line per code:
 *   CODE<tab>two,effective,deletion,indicator;two,effective,deletion,indicator;...
 * Grouping keeps the loaded table to one string per code instead of millions of objects.
 */
function buildCodingPairs(zips: readonly string[]) {
  const files = ptpTexts(zips);
  if (files.length === 0) return undefined;

  const byColumnOne = new Map<string, string[]>();
  let count = 0;
  for (const { text } of files) {
    for (const line of text.split(/\r?\n/)) {
      const [columnOne, columnTwo, , effective, deletion, indicator] = line.split("\t").map((cell) => cell.trim());
      const effectiveDate = isoDate(effective ?? "");
      if (!effectiveDate || !/^[0-9A-Z]{5}$/.test(columnOne ?? "") || !/^[0-9A-Z]{5}$/.test(columnTwo ?? "")) continue;
      const deletionDate = isoDate(deletion ?? "") ?? "";
      if (deletionDate && deletionDate < OLDEST_SERVICE_DATE) continue;
      const entry = `${columnTwo},${effectiveDate},${deletionDate},${indicator}`;
      const existing = byColumnOne.get(columnOne);
      if (existing) existing.push(entry);
      else byColumnOne.set(columnOne, [entry]);
      count += 1;
    }
  }
  const text = [...byColumnOne].map(([code, entries]) => `${code}\t${entries.join(";")}`).join("\n");
  return { text, count, source: files.map(({ name }) => name).join(", ") };
}

function main(): void {
  const zips = rawZips();

  const rates = buildRates(zips);
  const unitLimits = buildUnitLimits(zips);
  const codingPairs = buildCodingPairs(zips);

  const snapshot = {
    builtAt: new Date().toISOString().slice(0, 10),
    sources: { rates: rates?.source ?? null, unitLimits: unitLimits?.source ?? null, codingPairs: codingPairs?.source ?? null },
    medicareRatesCents: rates?.rates ?? null,
    unitLimits: unitLimits?.unitLimits ?? null,
  };
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(snapshot));
  if (codingPairs) writeFileSync(PAIRS_OUT, codingPairs.text);
  else rmSync(PAIRS_OUT, { force: true });

  const count = (value: object | null | undefined) => (value ? Object.keys(value).length : 0);
  console.log(`Rates:        ${rates ? `${count(rates.rates)} codes from ${rates.source}` : "MISSING (no PFS Relative Value zip)"}`);
  console.log(`Units limits: ${unitLimits ? `${count(unitLimits.unitLimits)} codes from ${unitLimits.source}` : "MISSING (no practitioner MUE zip)"}`);
  console.log(`Coding pairs: ${codingPairs ? `${codingPairs.count} pairs from ${codingPairs.source}` : "MISSING (no practitioner PTP zips; these are licence-gated)"}`);
  console.log(`Wrote ${OUT}`);
}

main();
