import { CSV_MAX_BYTES, type ImportErrorResponse, type ImportResponse } from "@lms/shared";
import { Alert, Button, Card, Icon, PageHeader } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, text } from "../lib/messages.js";
import { Link } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-017: bulk student import. The server checks everything again; these
// checks only save a round trip.

const t = text.import;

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
    if (!(file instanceof File) || file.size === 0) return setError(t.chooseFile);
    if (!file.name.toLowerCase().endsWith(".csv")) return setError(t.notCsv);
    if (file.size > CSV_MAX_BYTES) return setError(t.tooLarge);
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
      <PageHeader title={t.title} back={<Link href="/students"><Icon name="back" size={16} />{text.nav.students}</Link>} />
      <Card>
        <p>
          {t.firstLine} <code>name,email</code>, {t.help}
        </p>
        <p><a href="/students-example.csv" download>{t.example}</a></p>
        <form onSubmit={onSubmit} className="inline-form">
          <div className="field">
            <label htmlFor={fileId}>{t.file}</label>
            <input id={fileId} name="file" type="file" accept=".csv,text/csv" required />
          </div>
          <Button type="submit" className="primary" disabled={busy}>{busy ? t.busy : t.submit}</Button>
        </form>
      </Card>
      <Alert>{error}</Alert>
      {rows.length > 0 ? (
        <Card title={t.problemsTitle}>
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">{t.colLine}</th><th scope="col">{t.colProblem}</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.line}-${row.reason}`}><td>{row.line}</td><td>{t.reasons[row.reason]}</td></tr>
              ))}
            </tbody>
          </table></div>
        </Card>
      ) : null}
      {result ? (
        <Card title={t.doneTitle}>
          <Alert kind="success">
            {t.created(result.created)}
          </Alert>
          {result.skipped.length > 0 ? (
            <div className="table-wrap"><table className="table">
              <thead><tr><th scope="col">{t.colLine}</th><th scope="col">{t.colEmail}</th><th scope="col">{t.colSkipped}</th></tr></thead>
              <tbody>
                {result.skipped.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.email}</td>
                    <td>{row.reason === "exists" ? t.exists : t.repeated}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
