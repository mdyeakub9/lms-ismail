import type { AddInstructorRequest, AdminCourse, ManagedUser, Page, SubjectSummary } from "@lms/shared";
import { Field, FormModal, Tabs } from "@lms/ui";
import { useState } from "react";
import { Picker, type PickerItem } from "../components/Picker.js";
import { courseText as t, errorText, text } from "../lib/messages.js";
import { useSession } from "../lib/session.js";

const RESULTS = "8";
const WHO = [
  { value: "existing", label: t.inviteExisting },
  { value: "new", label: t.inviteNew },
] as const;

// REQ-ADM-092: one instructor, who has an account or not, for one or more
// subjects, or all of them in one step.
export function InviteInstructor({
  courseId,
  subjects,
  chosen,
  onDone,
  onClose,
}: {
  courseId: string;
  subjects: SubjectSummary[];
  /** The subject whose button was pressed, if any. */
  chosen?: string | undefined;
  onDone: (course: AdminCourse, name: string) => void;
  onClose: () => void;
}) {
  const { api } = useSession();
  const [ids, setIds] = useState<string[]>(chosen ? [chosen] : []);
  const [who, setWho] = useState<"existing" | "new">("existing");
  const [person, setPerson] = useState<PickerItem | null>(null);
  const all = ids.length === subjects.length;

  const find = async (q: string) => {
    const params = new URLSearchParams({ role: "INSTRUCTOR", pageSize: RESULTS, ...(q ? { q } : {}) });
    const found = await api.get<Page<ManagedUser>>(`/admin/users?${params.toString()}`);
    return found.items.map((u) => ({ id: u.id, label: u.name, detail: u.email }));
  };

  const onSubmit = (form: FormData) => {
    if (ids.length === 0) return t.inviteChooseSubject;
    if (who === "existing" && !person) return t.inviteChoosePerson;
    const name = who === "new" || !person ? String(form.get("name") ?? "").trim() : person.label;
    const body: AddInstructorRequest =
      who === "new" || !person ? { subjectIds: ids, name, email: String(form.get("email") ?? "").trim() } : { subjectIds: ids, instructorId: person.id };
    return api.post<AdminCourse>(`/admin/courses/${courseId}/instructors`, body).then((course) => onDone(course, name));
  };

  return (
    <FormModal
      title={t.inviteTitle}
      closeLabel={text.common.close}
      cancelLabel={t.cancel}
      submitLabel={t.inviteSubmit}
      errorText={errorText}
      onSubmit={onSubmit}
      onClose={onClose}
    >
      <fieldset className="choices">
        <legend>{t.inviteWho}</legend>
        <Tabs label={t.inviteWho} value={who} options={WHO} onChange={setWho} />
        {who === "existing" ? (
          <Picker label={t.inviteFind} placeholder={t.inviteFindHint} value={person} search={find} onChange={setPerson} />
        ) : (
          <>
            <Field label={t.inviteName} name="name" required maxLength={100} autoComplete="off" />
            <Field label={t.inviteEmail} hint={t.inviteNewHelp} name="email" type="email" required maxLength={254} autoComplete="off" />
          </>
        )}
      </fieldset>
      <fieldset className="choices">
        <legend>{t.inviteSubjects}</legend>
        {subjects.length > 1 ? (
          <label className="check">
            <input type="checkbox" checked={all} onChange={() => setIds(all ? [] : subjects.map((s) => s.id))} />
            <strong>{t.inviteAll}</strong>
          </label>
        ) : null}
        <div className="choice-grid">
          {subjects.map((s) => (
            <label className="check" key={s.id}>
              <input type="checkbox" checked={ids.includes(s.id)} onChange={(e) => setIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))} />
              <span className="grow">{s.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </FormModal>
  );
}
