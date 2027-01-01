import type { AdminCourse } from "@lms/shared";
import { Button, Card, ConfirmButton, CoverPhoto, useToast } from "@lms/ui";
import { useState } from "react";
import { courseText, coverText as t, errorText, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { PictureModal } from "./PictureModal.js";

// REQ-ADM-070: the course's own cover picture: upload, change, remove.
export function CoverCard({ course, onChange }: { course: AdminCourse; onChange: (course: AdminCourse) => void }) {
  const { api } = useSession();
  const toast = useToast();
  const [choosing, setChoosing] = useState(false);
  const path = `/admin/courses/${encodeURIComponent(course.id)}/cover`;
  const own = course.coverUrl !== null;
  const title = own ? t.change : t.upload;

  const upload = async (file: File) => {
    onChange(await api.putFile<AdminCourse>(path, file));
    setChoosing(false);
    toast.success(t.saved);
  };
  const remove = () => {
    toast.clear();
    api
      .delete<AdminCourse>(path)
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
      {choosing ? <PictureModal title={title} hint={t.hint} previewClass="cover-photo" onUpload={upload} onClose={() => setChoosing(false)} /> : null}
    </Card>
  );
}
