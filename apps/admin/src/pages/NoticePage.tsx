import { WEBSITE_TEXT_LIMITS as L, type AdminNotice } from "@lms/shared";
import { Alert, Button, Card, ConfirmButton, Field, Icon, PageHeader, TextArea } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { ApiError } from "../lib/api.js";
import { errorText, noticeText as t, websiteText } from "../lib/messages.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";
import { useLoad } from "../lib/useLoad.js";
import { NoticeBadge } from "./NoticesPage.js";

// REQ-ADM-031: add (id null) or change one notice.
export function NoticePage({ id }: { id: string | null }) {
  const { api } = useSession();
  const path = id ? `/admin/notices/${encodeURIComponent(id)}` : "/admin/notices";
  const { data: notice, error, setData, reload } = useLoad(path, async () => (id ? api.get<AdminNotice>(path) : null));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");

  const run = <T,>(action: Promise<T>, done: (value: T) => void) => {
    setBusy(true);
    setMessage("");
    setProblem("");
    action
      .then(done)
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.code === "invalid_status") {
          setProblem(t.changed);
          reload();
        } else setProblem(errorText(e));
      })
      .finally(() => setBusy(false));
  };

  const onSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = { title: String(form.get("title") ?? "").trim(), body: String(form.get("body") ?? "").trim() };
    if (!body.title || !body.body) {
      setProblem(errorText(new ApiError(400, "invalid_input", null)));
      return;
    }
    if (!id) {
      run(api.post<AdminNotice>(path, body), (made) => navigate(`/notices/${made.id}`, { replace: true }));
      return;
    }
    run(api.put<AdminNotice>(path, body), (saved) => {
      setData(saved);
      setDirty(false);
      setMessage(t.saved);
    });
  };

  const setPublished = (publish: boolean) =>
    run(api.post<AdminNotice>(`${path}/${publish ? "publish" : "unpublish"}`), (updated) => {
      setData(updated);
      setMessage(publish ? t.nowPublished : t.nowUnpublished);
    });

  const back = <Link href="/notices"><Icon name="back" size={16} />{t.back}</Link>;
  if (error) return <><div className="back">{back}</div><Alert>{error}</Alert></>;
  if (id && !notice) return null;

  return (
    <>
      <PageHeader
        title={notice?.title ?? t.newTitle}
        back={back}
        badge={notice ? <NoticeBadge notice={notice} /> : null}
        help={notice ? null : t.newHelp}
      />
      <Alert kind="success">{message}</Alert>
      <Alert>{problem}</Alert>
      <div className="with-aside">
        <Card title={t.formTitle}>
          <form onSubmit={onSave} onChange={() => setDirty(true)}>
            <Field label={t.fieldTitle} name="title" required maxLength={L.noticeTitle} defaultValue={notice?.title} hint={websiteText.upTo(L.noticeTitle)} />
            <TextArea label={t.fieldBody} name="body" required rows={10} maxLength={L.noticeBody} defaultValue={notice?.body} hint={websiteText.upTo(L.noticeBody)} />
            {notice?.publishedAt ? <p className="muted">{t.liveHint}</p> : null}
            <Button type="submit" className="primary" disabled={busy || !dirty}>{notice ? t.save : t.create}</Button>
          </form>
        </Card>
        {notice ? (
          <div className="stack aside">
            <Card title={t.statusTitle}>
              <div className="decision">
                <ConfirmButton
                  key={String(notice.publishedAt)}
                  className=""
                  label={notice.publishedAt ? t.unpublish : t.publish}
                  question={notice.publishedAt ? t.confirmUnpublish : t.confirmPublish}
                  cancelLabel={t.cancel}
                  disabled={busy || dirty}
                  onConfirm={() => setPublished(!notice.publishedAt)}
                />
                {dirty ? <p className="muted">{t.saveFirst}</p> : null}
                <ConfirmButton
                  label={t.remove}
                  icon="trash"
                  question={t.confirmRemove}
                  cancelLabel={t.cancel}
                  disabled={busy}
                  onConfirm={() => run(api.delete(path), () => navigate("/notices"))}
                />
              </div>
            </Card>
          </div>
        ) : null}
      </div>
    </>
  );
}
