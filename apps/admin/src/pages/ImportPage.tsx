import { CSV_MAX_BYTES, type ImportErrorResponse, type ImportResponse, type ImportRowError } from "@lms/shared";
import { Button } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { Alert, Card } from "../components/ui.js";
import { ApiError } from "../lib/api.js";
import { errorText } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-017: bulk student import. The server checks everything again; these
// checks only save a round trip.

const REASONS: Record<ImportRowError, string> = {
  wrong_columns: "The columns are not right (the first line must be exactly: name,email)",
  invalid_name: "Name is empty or too long",
  invalid_email: "Email is not valid",
  too_many_rows: "Too many rows: at most 500 students per file",
};

function isImportError(body: unknown): body is ImportErrorResponse {
  return typeof body === "object" && body !== null && "error" in body && body.error === "invalid_rows" && "rows" in body;
}

export function ImportPage() {
  const { api } = useSession();
  const fileId = useId();
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [rows, setRows] = useState<ImportErrorResponse["rows"]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    setResult(null);
    setRows([]);
    setError("");
    if (!(file instanceof File) || file.size === 0) return setError("Choose a .csv file first.");
    if (!file.name.toLowerCase().endsWith(".csv")) return setError("The file must be a .csv file.");
    if (file.size > CSV_MAX_BYTES) return setError("The file is larger than 1 MB.");
    setBusy(true);
    file
      .text()
      .then((csv) => api.post<ImportResponse>("/admin/students/import", { csv }))
      .then(setResult)
      .catch((e: unknown) => {
        if (e instanceof ApiError && isImportError(e.body)) setRows(e.body.rows);
        else setError(errorText(e));
      })
      .finally(() => setBusy(false));
  };

  return (
    <>
      <p><Link href="/students">← Students</Link></p>
      <h1>Import students from CSV</h1>
      <Card>
        <p>
          The first line must be <code>name,email</code>, then one student per line. At most 500 students and 1 MB per file.
          If any line is wrong, nobody is added and the wrong lines are listed. Emails that already have an account are skipped.
        </p>
        <p><a href="/students-example.csv" download>Download an example file</a></p>
        <form onSubmit={onSubmit} className="inline-form">
          <div className="field">
            <label htmlFor={fileId}>CSV file</label>
            <input id={fileId} name="file" type="file" accept=".csv,text/csv" required />
          </div>
          <Button type="submit" className="primary" disabled={busy}>{busy ? "Importing…" : "Import"}</Button>
        </form>
      </Card>
      <Alert>{error}</Alert>
      {rows.length > 0 ? (
        <Card title="Nothing was imported. Fix these lines and try again:">
          <table className="table">
            <thead><tr><th>Line</th><th>Problem</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.line}-${row.reason}`}><td>{row.line}</td><td>{REASONS[row.reason]}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : null}
      {result ? (
        <Card title="Import finished">
          <Alert kind="success">
            {result.created} student{result.created === 1 ? "" : "s"} added. Each one gets an invitation email.
          </Alert>
          {result.skipped.length > 0 ? (
            <table className="table">
              <thead><tr><th>Line</th><th>Email</th><th>Skipped because</th></tr></thead>
              <tbody>
                {result.skipped.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.email}</td>
                    <td>{row.reason === "exists" ? "Already has an account" : "Repeated in the file"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
