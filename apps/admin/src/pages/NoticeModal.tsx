import { WEBSITE_TEXT_LIMITS as L, type AdminNotice } from "@lms/shared";
import { Button, ConfirmButton, Field, Modal, TextArea, useToast } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { LeaveQuestion } from "../components/LeaveQuestion.js";
import { NoticeBadge } from "../components/NoticeBadge.js";
import { ApiError } from "../lib/api.js";
import { errorText, noticeText as t, websiteText } from "../lib/messages.js";
import { useSession } from "../lib/session.js";

// REQ-ADM-031: add (notice null) or change one notice.
export function NoticeModal({ notice, onDone, onClose }: { notice: AdminNotice | null; onDone: () => void; onClose: () => void }) {
  const { api } = useSession();
  const toast = useToast();
  const [title, setTitle] = useState(notice?.title ?? "");
  const [body, setBody] = useState(notice?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const path = notice ? `/admin/notices/${encodeURIComponent(notice.id)}` : "/admin/notices";
  const dirty = title !== (notice?.title ?? "") || body !== (notice?.body ?? "");

  /** Every action ends the same way: a toast, the new list, and the modal closes. */
  const run = (action: Promise<unknown>, message: string) => {
    toast.clear();
    setBusy(true);
    action
      .then(() => {
        toast.success(message);
        onDone();
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.code === "invalid_status") {
          toast.error(t.changed);
          onDone();
          return;
        }
        toast.error(errorText(e));
        setBusy(false);
      });
  };

  const onSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const input = { title: title.trim(), body: body.trim() };
    if (!input.title || !input.body) {
      toast.error(errorText(new ApiError(400, "invalid_input", null)));
      return;
    }
    if (notice) run(api.put(path, input), t.saved);
    else run(api.post(path, input), t.created);
  };

  return (
    <Modal
      size="wide"
      title={<span className="builder-title">{notice ? t.editTitle : t.newTitle}{notice ? <NoticeBadge notice={notice} /> : null}</span>}
      closeLabel={t.close}
      onClose={() => (dirty ? setLeaving(true) : onClose())}
    >
      <form onSubmit={onSave}>
        <p className="muted">{notice ? (notice.publishedAt ? t.liveHint : null) : t.newHelp}</p>
        <Field label={t.fieldTitle} required maxLength={L.noticeTitle} value={title} onChange={(e) => setTitle(e.target.value)} hint={websiteText.upTo(L.noticeTitle)} />
        <TextArea label={t.fieldBody} required rows={9} maxLength={L.noticeBody} value={body} onChange={(e) => setBody(e.target.value)} hint={websiteText.upTo(L.noticeBody)} />
        <div className="modal-actions">
          <Button type="submit" className="primary" disabled={busy || !dirty}>{notice ? t.save : t.create}</Button>
          {notice ? (
            <>
              <ConfirmButton
                className=""
                label={notice.publishedAt ? t.unpublish : t.publish}
                question={notice.publishedAt ? t.confirmUnpublish : t.confirmPublish}
                cancelLabel={t.cancel}
                disabled={busy || dirty}
                onConfirm={() =>
                  notice.publishedAt
                    ? run(api.post(`${path}/unpublish`), t.nowUnpublished)
                    : run(api.post(`${path}/publish`), t.nowPublished)
                }
              />
              <ConfirmButton
                label={t.remove}
                icon="trash"
                question={t.confirmRemove}
                cancelLabel={t.cancel}
                disabled={busy}
                onConfirm={() => run(api.delete(path), t.removed)}
              />
            </>
          ) : null}
        </div>
        {notice && dirty ? <p className="muted">{t.saveFirst}</p> : null}
      </form>
      {leaving ? <LeaveQuestion onStay={() => setLeaving(false)} onLeave={onClose} /> : null}
    </Modal>
  );
}
