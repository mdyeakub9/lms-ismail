import { COVER_LIMITS, type CourseDetail } from "@lms/shared";
import { Button, Card, ConfirmButton, CoverPhoto, Field, FormModal, useToast } from "@lms/ui";
import { useState, type ChangeEvent } from "react";
import { courseText, coverText as t, errorText, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";

/** What is wrong with a chosen file, before it is sent. The API checks the content again. */
export function coverProblem(file: Pick<File, "type" | "size">): string {
  if (!COVER_LIMITS.types.some((type) => type === file.type)) return t.wrongType;
  return file.size > COVER_LIMITS.maxBytes ? t.tooBig : "";
}

// REQ-ADM-070: the course's own cover picture: upload, change, remove.
export function CoverCard({ course, onChange }: { course: CourseDetail; onChange: (course: CourseDetail) => void }) {
  const { api } = useSession();
  const toast = useToast();
  const [choosing, setChoosing] = useState(false);
  const path = `/admin/courses/${encodeURIComponent(course.id)}/cover`;
  const own = course.coverUrl !== null;
  const title = own ? t.change : t.upload;

  const upload = async (file: File) => {
    onChange(await api.putFile<CourseDetail>(path, file));
    setChoosing(false);
    toast.success(t.saved);
  };
  const remove = () => {
    toast.clear();
    api
      .delete<CourseDetail>(path)
      .then((next) => {
        onChange(next);
        toast.success(t.removed);
      })
      .catch((e: unknown) => toast.error(errorText(e)));
  };

  return (
    <Card title={courseText.coverTitle}>
      {own ? <CoverPhoto seed={course.id} url={course.coverUrl} /> : null}
      <p className="muted">{own ? t.own : t.none}</p>
      <div className="actions">
        <Button icon="edit" onClick={() => setChoosing(true)}>{title}</Button>
        {own ? <ConfirmButton icon="trash" label={t.remove} question={t.confirmRemove} cancelLabel={text.common.cancel} onConfirm={remove} /> : null}
      </div>
      {choosing ? <CoverModal title={title} onUpload={upload} onClose={() => setChoosing(false)} /> : null}
    </Card>
  );
}

function CoverModal({ title, onUpload, onClose }: { title: string; onUpload: (file: File) => Promise<void>; onClose: () => void }) {
  const [preview, setPreview] = useState("");

  const onChoose = (event: ChangeEvent<HTMLInputElement>) => {
    setPreview("");
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || coverProblem(file)) return;
    // A data: address, because the portal's security headers allow no blob: pictures.
    const reader = new FileReader();
    reader.onload = () => {
      // Not when another file was chosen while this one was being read.
      if (input.files?.[0] === file) setPreview(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const onSubmit = (form: FormData) => {
    const file = form.get("picture");
    if (!(file instanceof File)) return t.wrongType;
    return coverProblem(file) || onUpload(file);
  };

  return (
    <FormModal
      title={title}
      closeLabel={text.common.close}
      cancelLabel={text.common.cancel}
      submitLabel={t.send}
      errorText={errorText}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <Field label={t.file} hint={t.hint} name="picture" type="file" accept={COVER_LIMITS.types.join(",")} required onChange={onChoose} />
      {preview ? <img className="cover-photo" src={preview} alt={t.preview} /> : null}
    </FormModal>
  );
}
