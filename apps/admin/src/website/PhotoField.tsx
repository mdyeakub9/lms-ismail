import type { TeamPhoto } from "@lms/shared";
import { Button, useToast } from "@lms/ui";
import { useState } from "react";
import { PictureModal } from "../components/PictureModal.js";
import { websiteText as t } from "../lib/messages.js";
import { useSession } from "../lib/session.js";

// The photo of a team member (REQ-ADM-036). It is uploaded at once, but
// visitors see it only after the draft with its ID is published.
export function PhotoField({ value, photos, onUploaded, onChange }: {
  value: string;
  photos: readonly TeamPhoto[];
  onUploaded: (photo: TeamPhoto) => void;
  onChange: (id: string) => void;
}) {
  const { api } = useSession();
  const toast = useToast();
  const [choosing, setChoosing] = useState(false);
  const url = photos.find((photo) => photo.id === value)?.url;
  const title = value ? t.changePhoto : t.addPhoto;
  return (
    <div className="field">
      <span className="field-label">{t.fields.photo}</span>
      <div className="member-photo">
        {url ? <img src={url} alt="" /> : null}
        <Button onClick={() => setChoosing(true)}>{title}</Button>
        {value ? <Button className="quiet" icon="trash" onClick={() => onChange("")}>{t.removePhoto}</Button> : null}
      </div>
      {choosing ? (
        <PictureModal
          title={title}
          hint={t.photoHint}
          previewClass="member-photo-preview"
          onClose={() => setChoosing(false)}
          onUpload={async (file) => {
            const photo = await api.postFile<TeamPhoto>("/admin/website/team-photos", file);
            onUploaded(photo);
            onChange(photo.id);
            setChoosing(false);
            toast.success(t.photoAdded);
          }}
        />
      ) : null}
    </div>
  );
}
