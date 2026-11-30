import { toCSV } from "./csv";

/** Save rows as a CSV file in the browser (demo exports; nothing leaves the device). */
export function downloadCsv(filename: string, rows: (string | number)[][]) {
  // Stop spreadsheet apps from running a typed value as a formula.
  const safe = rows.map((r) => r.map((v) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v)));
  const url = URL.createObjectURL(new Blob([toCSV(safe)], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
