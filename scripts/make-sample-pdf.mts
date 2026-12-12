/**
 * Writes public/sample-bill.pdf: a synthetic itemized bill people can upload to try the app.
 *
 *   pnpm sample-pdf
 *
 * A minimal single-page PDF with a text layer, built by hand so no PDF library is needed.
 * It matches the "one of each Finding" sample. Everything on it is invented.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

const LINES = [
  "LAKESHORE EMERGENCY PHYSICIANS (sample - not a real bill)",
  "Itemized bill      Account SAMPLE-0043      Bill date 11/21/2026",
  "Patient: Jordan Avery (sample patient)",
  "",
  "Date        Code      Service                       Units   Amount",
  "----------  --------  ----------------------------  -----  --------",
  "11/03/2026  99284-25  Emergency department visit        1    520.00",
  "11/03/2026  71046     Chest imaging                     1    412.00",
  "11/03/2026  85025     Blood cell test                   1     98.00",
  "11/03/2026  85025     Blood cell test                   1     98.00",
  "11/03/2026  80053     Blood chemistry test              1    214.00",
  "11/03/2026  82947     Blood sugar test                  1     48.00",
  "11/03/2026  96374     Medication given by vein          1    165.00",
  "11/03/2026  J1885     Anti-inflammatory injection      12    384.00",
  "",
  "                                         Total billed        1939.00",
];

const escape = (line: string) => line.replace(/[\\()]/g, (char) => `\\${char}`);

const content = `BT /F1 10 Tf 50 740 Td 14 TL\n${LINES.map((line) => `(${escape(line)}) Tj T*`).join("\n")}\nET`;

const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
  `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
];

let pdf = "%PDF-1.4\n";
const offsets = objects.map((object, index) => {
  const offset = Buffer.byteLength(pdf, "latin1");
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  return offset;
});
const xref = Buffer.byteLength(pdf, "latin1");
pdf +=
  `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
  offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("") +
  `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

const out = path.join(process.cwd(), "public", "sample-bill.pdf");
writeFileSync(out, pdf, "latin1");
console.log(`Wrote ${out} (${Buffer.byteLength(pdf, "latin1")} bytes)`);
