import { COVER_LIMITS } from "@lms/shared";
import { Field, FormModal } from "@lms/ui";
import { useState, type ChangeEvent } from "react";
import { coverText as t, errorText, text } from "../lib/messages.js";

/** What is wrong with a chosen file, before it is sent. The API checks the content again. */
export function pictureProblem(file: Pick<File, "type" | "size">): string {
  if (!COVER_LIMITS.types.some((type) => type === file.type)) return t.wrongType;
  return file.size > COVER_LIMITS.maxBytes ? t.tooBig : "";
}

/** Chooses and sends one picture: a course cover or the photo of a team member. */
export function PictureModal({ title, hint, previewClass, onUpload, onClose }: { title: string; hint: string; previewClass: string; onUpload: (file: File) => Promise<void>; onClose: () => void }) {
  const [preview, setPreview] = useState("");

  const onChoose = (event: ChangeEvent<HTMLInputElement>) => {
    setPreview("");
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || pictureProblem(file)) return;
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
    return pictureProblem(file) || onUpload(file);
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
      <Field label={t.file} hint={hint} name="picture" type="file" accept={COVER_LIMITS.types.join(",")} required onChange={onChoose} />
      {preview ? <img className={previewClass} src={preview} alt={t.preview} /> : null}
    </FormModal>
  );
}
