import { CSV_MAX_BYTES, type ImportErrorResponse, type ImportResponse } from "@lms/shared";
import { Button, Card, Icon, PageHeader, useToast } from "@lms/ui";
import { useId, useState, type FormEvent } from "react";
import { ListPager } from "../components/ui.js";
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

const PAGE_SIZE = 25;

/** A file can have hundreds of lines with a problem: shown one page at a time. */
function usePages<T>(all: readonly T[]) {
  const [shown, setShown] = useState({ all, page: 1 });
  // Another result starts at its first page.
  const page = shown.all === all ? shown.page : 1;
  return {
    items: all.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    pager: <ListPager page={page} pageSize={PAGE_SIZE} total={all.length} onPage={(next) => setShown({ all, page: next })} />,
  };
}

export function ImportPage() {
  const { api } = useSession();
  const toast = useToast();
  const fileId = useId();
  const [skipped, setSkipped] = useState<ImportResponse["skipped"]>([]);
  const [rows, setRows] = useState<ImportErrorResponse["rows"]>([]);
  const [busy, setBusy] = useState(false);
  const problems = usePages(rows);
  const left = usePages(skipped);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("file");
    setSkipped([]);
    setRows([]);
    toast.clear();
    if (!(file instanceof File) || file.size === 0) return toast.error(t.chooseFile);
    if (!file.name.toLowerCase().endsWith(".csv")) return toast.error(t.notCsv);
    if (file.size > CSV_MAX_BYTES) return toast.error(t.tooLarge);
    setBusy(true);
    file
      .text()
      .then((csv) => api.post<ImportResponse>("/admin/students/import", { csv }))
      .then((result) => {
        setSkipped(result.skipped);
        toast.success(t.created(result.created));
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && isImportError(e.body)) setRows(e.body.rows);
        else toast.error(errorText(e));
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
      {rows.length > 0 ? (
        <Card flush title={t.problemsTitle}>
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">{t.colLine}</th><th scope="col">{t.colProblem}</th></tr></thead>
            <tbody>
              {problems.items.map((row) => (
                <tr key={`${row.line}-${row.reason}`}><td>{row.line}</td><td>{t.reasons[row.reason]}</td></tr>
              ))}
            </tbody>
          </table></div>
          {problems.pager}
        </Card>
      ) : null}
      {skipped.length > 0 ? (
        <Card flush title={t.doneTitle}>
          <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">{t.colLine}</th><th scope="col">{t.colEmail}</th><th scope="col">{t.colSkipped}</th></tr></thead>
            <tbody>
              {left.items.map((row) => (
                <tr key={row.line}>
                  <td>{row.line}</td>
                  <td>{row.email}</td>
                  <td>{row.reason === "exists" ? t.exists : t.repeated}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {left.pager}
        </Card>
      ) : null}
    </>
  );
}
