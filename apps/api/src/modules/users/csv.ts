import { CSV_HEADER, EmailSchema, NameSchema, type ImportRowError } from "@lms/shared";

// CSV student import parsing (REQ-ADM-017, REQ-API-018). The file is parsed in
// memory only and never stored. RFC 4180 style: comma separated, fields may be
// quoted with "", and "" inside quotes is one quote.

export interface CsvRow {
  /** Line number in the file (the header is line 1). */
  line: number;
  name: string;
  email: string;
}

export type CsvResult =
  | { ok: true; rows: CsvRow[] }
  | { ok: false; errors: { line: number; reason: ImportRowError }[] };

/** Splits CSV text into records of fields, with the line each record starts on. Null if quotes are broken. */
function records(text: string): { line: number; fields: string[] }[] | null {
  const out: { line: number; fields: string[] }[] = [];
  let fields: string[] = [];
  let field = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  let atFieldStart = true;

  for (let i = 0; i < text.length; i++) {
    const ch = text.charAt(i);
    if (quoted) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        if (ch === "\n") line++;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && atFieldStart) {
      quoted = true;
      atFieldStart = false;
    } else if (ch === ",") {
      fields.push(field);
      field = "";
      atFieldStart = true;
    } else if (ch === "\r" && text.charAt(i + 1) === "\n") {
      continue;
    } else if (ch === "\n" || ch === "\r") {
      fields.push(field);
      out.push({ line: start, fields });
      fields = [];
      field = "";
      line++;
      start = line;
      atFieldStart = true;
    } else if (ch === '"') {
      return null; // a quote in the middle of an unquoted field
    } else {
      field += ch;
      atFieldStart = false;
    }
  }
  if (quoted) return null;
  if (field !== "" || fields.length > 0) {
    fields.push(field);
    out.push({ line: start, fields });
  }
  return out;
}

/** True for text that is not plain text (NUL or other control characters except tab and line breaks). */
function looksBinary(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const allowedControl = code === 9 || code === 10 || code === 13;
    if ((code < 32 && !allowedControl) || code === 127 || code === 0xfffd) return true;
  }
  return false;
}

export function parseStudentCsv(input: string, maxRows: number): CsvResult {
  const text = input.startsWith("\uFEFF") ? input.slice(1) : input;
  if (looksBinary(text)) return { ok: false, errors: [{ line: 1, reason: "wrong_columns" }] };
  const all = records(text);
  if (!all) return { ok: false, errors: [{ line: 1, reason: "wrong_columns" }] };

  const [header, ...body] = all;
  const headerText = header?.fields.map((f) => f.trim().toLowerCase()).join(",");
  if (headerText !== CSV_HEADER) return { ok: false, errors: [{ line: 1, reason: "wrong_columns" }] };

  // Blank lines are ignored.
  const data = body.filter((r) => !(r.fields.length === 1 && r.fields[0]?.trim() === ""));
  if (data.length === 0) return { ok: false, errors: [{ line: 2, reason: "wrong_columns" }] };
  if (data.length > maxRows) {
    return { ok: false, errors: [{ line: data.at(maxRows)?.line ?? 1, reason: "too_many_rows" }] };
  }

  const rows: CsvRow[] = [];
  const errors: { line: number; reason: ImportRowError }[] = [];
  for (const record of data) {
    if (record.fields.length !== 2) {
      errors.push({ line: record.line, reason: "wrong_columns" });
      continue;
    }
    const name = NameSchema.safeParse(record.fields[0]);
    const email = EmailSchema.safeParse(record.fields[1]);
    if (!name.success) errors.push({ line: record.line, reason: "invalid_name" });
    else if (!email.success) errors.push({ line: record.line, reason: "invalid_email" });
    else rows.push({ line: record.line, name: name.data, email: email.data });
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, rows };
}
