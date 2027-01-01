/** Minimal one-sheet .xlsx writer (uncompressed zip, text cells), so no new dependency is needed. */
const enc = new TextEncoder();
const crc = (b: Uint8Array) => { let c = ~0; for (const x of b) { c ^= x; for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const le = (...f: [number, number][]) => f.flatMap(([v, n]) => Array.from({ length: n }, (_, i) => (v >>> (8 * i)) & 255));

export function toXlsx(rows: string[][]) {
  const ns = "http://schemas.openxmlformats.org", type = "application/vnd.openxmlformats-officedocument.spreadsheetml";
  const rel = (target: string, kind: string) => `<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="r1" Type="${ns}/officeDocument/2006/relationships/${kind}" Target="${target}"/></Relationships>`;
  const files = [
    ["[Content_Types].xml", `<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}.worksheet+xml"/></Types>`],
    ["_rels/.rels", rel("xl/workbook.xml", "officeDocument")],
    ["xl/workbook.xml", `<workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="r1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", rel("worksheets/sheet1.xml", "worksheet")],
    ["xl/worksheets/sheet1.xml", `<worksheet xmlns="${ns}/spreadsheetml/2006/main"><sheetData>${rows.map((r) => `<row>${r.map((c) => `<c t="inlineStr"><is><t>${xml(c)}</t></is></c>`).join("")}</row>`).join("")}</sheetData></worksheet>`],
  ];
  const body: number[] = [], dir: number[] = [];
  for (const [name, text] of files) {
    const n = enc.encode(name!), d = enc.encode(text!), offset = body.length;
    const common = le([20, 2], [0x800, 2], [0, 2], [0, 2], [33, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]);
    body.push(...le([0x04034b50, 4]), ...common, ...n);
    for (const x of d) body.push(x);
    dir.push(...le([0x02014b50, 4], [20, 2]), ...common, ...le([0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]), ...n);
  }
  return new Uint8Array(body.concat(dir, le([0x06054b50, 4], [0, 4], [files.length, 2], [files.length, 2], [dir.length, 4], [body.length, 4], [0, 2])));
}
