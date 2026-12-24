import { WEBSITE_TEXT_LIMITS as L, WebsiteContentSchema, type AdminWebsiteResponse, type WebsiteContent } from "@lms/shared";
import { Alert, Badge, Button, Card, ConfirmButton, Field, PageHeader, TextArea } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { formatDate } from "../components/ui.js";
import { ApiError } from "../lib/api.js";
import { errorText, websiteText as t } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";

const PATH = "/admin/website";

// REQ-ADM-030: a draft of the website's texts, made public with "Publish".
export function WebsitePage() {
  const { api } = useSession();
  const { data, error, setData, reload } = useLoad(PATH, () => api.get<AdminWebsiteResponse>(PATH));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [conflict, setConflict] = useState(false);

  const run = (action: Promise<AdminWebsiteResponse>, done: string) => {
    setBusy(true);
    setMessage("");
    setProblem("");
    action
      .then((updated) => {
        setData(updated);
        setDirty(false);
        setConflict(false);
        setMessage(done);
      })
      .catch((e: unknown) => {
        setProblem(errorText(e));
        // The typed texts stay in the form until the admin asks for the newest ones.
        setConflict(e instanceof ApiError && e.code === "version_conflict");
      })
      .finally(() => setBusy(false));
  };

  if (error) return <Alert>{error}</Alert>;
  if (!data) return null;

  const onSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = WebsiteContentSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const names = new Set(parsed.error.issues.map((issue) => t.fields[issue.path[0] as keyof WebsiteContent]));
      setMessage("");
      setProblem(t.check([...names].join(", ")));
      return;
    }
    run(api.put(`${PATH}/draft`, { version: data.version, content: parsed.data }), t.saved);
  };

  const loadNewest = () => {
    setProblem("");
    setConflict(false);
    setDirty(false);
    reload();
  };

  const d = data.draft;
  const line = (name: keyof WebsiteContent, max: number, required = false) => ({
    name,
    label: t.fields[name],
    hint: t.upTo(max),
    defaultValue: d[name],
    maxLength: max,
    required,
  });

  return (
    <>
      <PageHeader
        title={t.title}
        help={t.help}
        badge={data.unpublishedChanges ? <Badge tone="warn">{t.pending}</Badge> : <Badge tone="ok">{t.live}</Badge>}
      />
      <Alert kind="success">{message}</Alert>
      {problem ? (
        <Alert>
          {problem} {conflict ? <Button onClick={loadNewest}>{t.loadNewest}</Button> : null}
        </Alert>
      ) : null}
      {/* A new version fills the form again. */}
      <form className="with-aside" key={data.version} onSubmit={onSave} onChange={() => setDirty(true)}>
        <div className="stack">
          <Card title={t.heroTitle}>
            <Field {...line("siteName", L.siteName, true)} />
            <Field {...line("heroTitle", L.heroTitle, true)} />
            <TextArea {...line("heroSubtitle", L.heroSubtitle)} rows={2} />
            <Field {...line("heroButton", L.heroButton, true)} />
          </Card>
          <Card title={t.aboutTitle}>
            <TextArea {...line("about", L.about)} rows={8} />
          </Card>
          <Card title={t.contactTitle}>
            <p className="muted">{t.contactHelp}</p>
            <Field name="contactEmail" label={t.fields.contactEmail} type="email" defaultValue={d.contactEmail} maxLength={254} />
            <Field {...line("contactPhone", L.contactPhone)} type="tel" hint={t.phoneHint} />
            <TextArea {...line("contactAddress", L.contactAddress)} rows={3} />
          </Card>
          <Card title={t.seoTitle}>
            <p className="muted">{t.seoHelp}</p>
            <Field {...line("seoTitle", L.seoTitle, true)} />
            <TextArea {...line("seoDescription", L.seoDescription)} rows={3} />
          </Card>
        </div>
        <div className="stack aside sticky-aside">
          <Card title={t.publishTitle}>
            <p className="muted">{data.publishedAt ? t.lastPublished(formatDate(data.publishedAt)) : t.neverPublished}</p>
            <div className="decision">
              <Button type="submit" className="primary" disabled={busy || !dirty}>{t.save}</Button>
              {data.unpublishedChanges ? (
                <ConfirmButton
                  className=""
                  label={t.publish}
                  question={t.confirmPublish}
                  cancelLabel={t.cancel}
                  disabled={busy || dirty}
                  onConfirm={() => run(api.post(`${PATH}/publish`, { version: data.version }), t.published)}
                />
              ) : null}
              {dirty && data.unpublishedChanges ? <p className="muted">{t.saveFirst}</p> : null}
            </div>
          </Card>
        </div>
      </form>
    </>
  );
}
