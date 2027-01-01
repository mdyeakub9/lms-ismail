import {
  DEFAULT_WEBSITE_CONTENT,
  MAX_SECTIONS,
  SECTION_TYPES,
  type AdminWebsiteResponse,
  type PublicCourseListItem,
  type PublicNotice,
  type SectionType,
  type TeamPhoto,
  type WebsiteContent,
} from "@lms/shared";
import { Alert, Badge, Button, ConfirmButton, Icon, IconButton, Modal, Tabs, useToast } from "@lms/ui";
import { useEffect, useState } from "react";
import { LeaveQuestion } from "../components/LeaveQuestion.js";
import { ApiError } from "../lib/api.js";
import { errorText, websiteText as t } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import { canAdd, firstProblem, insertAfter, isSitePart, moveTo, newId, newSection, type Problem } from "./model.js";
import { PartList, SECTION_ICONS } from "./PartList.js";
import { Preview, type Device } from "./Preview.js";
import { SectionEditor, SiteEditor } from "./SectionEditor.js";

const PATH = "/admin/website";

type Unsaved = { version: number; content: WebsiteContent; uploaded: TeamPhoto[] };
/** Changes that are not saved yet survive the browser's back button (in memory only). */
let unsaved: Unsaved | null = null;

function AddSection({ content, onAdd, onClose }: { content: WebsiteContent; onAdd: (type: SectionType) => void; onClose: () => void }) {
  return (
    <Modal title={t.addSection} closeLabel={t.close} onClose={onClose}>
      <ul className="section-types">
        {SECTION_TYPES.map((type) => {
          const possible = canAdd(content.sections, type);
          return (
            <li key={type}>
              <button type="button" disabled={!possible} onClick={() => onAdd(type)}>
                <Icon name={SECTION_ICONS[type]} />
                <span><strong>{t.types[type].name}</strong><small>{possible ? t.types[type].help : t.onlyOnce}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

// REQ-ADM-032: the full-page modal in which the website is designed.
export function Builder({
  website,
  courses,
  notices,
  onSaved,
  onNewest,
  onClose,
}: {
  website: AdminWebsiteResponse;
  courses: PublicCourseListItem[];
  notices: PublicNotice[];
  onSaved: (website: AdminWebsiteResponse) => void;
  /** Loads what another admin saved in the meantime. */
  onNewest: () => void;
  onClose: () => void;
}) {
  const { api } = useSession();
  const toast = useToast();
  const [content, setContent] = useState(unsaved?.content ?? website.draft);
  /** The version these texts are based on. The API refuses the draft when it is not the newest one. */
  const [version, setVersion] = useState(unsaved?.version ?? website.version);
  /** Photos uploaded here, until the saved draft brings their links. */
  const [uploaded, setUploaded] = useState<TeamPhoto[]>(unsaved?.uploaded ?? []);
  const teamPhotos = [...website.teamPhotos, ...uploaded];
  const [part, setPart] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>(() => (window.matchMedia("(max-width: 900px)").matches ? "phone" : "desktop"));
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [dialog, setDialog] = useState<"add" | "leave" | "conflict" | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const dirty = content !== website.draft;

  useEffect(() => {
    unsaved = dirty ? { version, content, uploaded } : null;
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, content, version, uploaded]);

  const change = (next: Partial<WebsiteContent>) => {
    setProblem(null);
    setContent((old) => ({ ...old, ...next }));
  };
  const setSections = (sections: WebsiteContent["sections"]) => change({ sections });
  const open = (next: string | null) => {
    setProblem(null);
    setPart(next);
  };

  const take = (newest: AdminWebsiteResponse) => {
    setContent(newest.draft);
    setVersion(newest.version);
    onSaved(newest);
  };

  /** Saves what is not saved yet; answers with the newest state, or null when it did not work. */
  const save = async (): Promise<AdminWebsiteResponse | null> => {
    if (!dirty) return website;
    const wrong = firstProblem(content);
    if (wrong) {
      setPart(wrong.part);
      setTab("edit");
      setProblem(wrong);
      toast.error(t.check(t.fields[wrong.field] ?? wrong.field));
      return null;
    }
    const saved = await api.put<AdminWebsiteResponse>(`${PATH}/draft`, { version, content });
    take(saved);
    return saved;
  };

  const run = async (action: () => Promise<void>) => {
    toast.clear();
    setBusy(true);
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.code === "version_conflict") setDialog("conflict");
      else toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const onSave = () => run(async () => {
    if (await save()) toast.success(t.saved);
  });

  const onPublish = () => run(async () => {
    const saved = await save();
    if (!saved) return;
    const published = await api.post<AdminWebsiteResponse>(`${PATH}/publish`, { version: saved.version });
    take(published);
    toast.success(t.published);
  });

  const leave = () => {
    unsaved = null;
    onClose();
  };

  const at = content.sections.findIndex((section) => section.id === part);
  const section = content.sections.find((s) => s.id === part);
  const status = dirty ? <Badge tone="warn">{t.unsaved}</Badge>
    : website.unpublishedChanges ? <Badge tone="warn">{t.pending}</Badge>
    : <Badge tone="ok">{t.live}</Badge>;

  return (
    <Modal
      size="full"
      title={<span className="builder-title">{t.title}{status}</span>}
      closeLabel={t.close}
      onClose={() => (dirty ? setDialog("leave") : leave())}
      actions={
        <>
          <Button onClick={() => void onSave()} disabled={busy || !dirty}>{t.save}</Button>
          <ConfirmButton
            className="primary"
            label={t.publish}
            question={t.confirmPublish}
            cancelLabel={t.cancel}
            disabled={busy || !(dirty || website.unpublishedChanges)}
            onConfirm={() => void onPublish()}
          />
        </>
      }
    >
      <div className={`builder show-${tab}`}>
        <div className="builder-tabs">
          <Tabs label={t.view} value={tab} options={[{ value: "edit", label: t.edit }, { value: "preview", label: t.preview }]} onChange={setTab} />
        </div>
        <div key={part ?? "all"} className="builder-side">
          {section || (part && isSitePart(part)) ? (
            <div className="editor">
              <div className="editor-head">
                <Button className="quiet" icon="back" onClick={() => open(null)}>{t.allParts}</Button>
                {section ? (
                  <div className="actions">
                    <IconButton icon="up" label={t.moveUp} disabled={at === 0} onClick={() => setSections(moveTo(content.sections, section.id, at - 1))} />
                    <IconButton icon="down" label={t.moveDown} disabled={at === content.sections.length - 1} onClick={() => setSections(moveTo(content.sections, section.id, at + 1))} />
                    <IconButton
                      icon="copy"
                      label={t.duplicate}
                      disabled={!canAdd(content.sections, section.type) || content.sections.length >= MAX_SECTIONS}
                      onClick={() => {
                        const copy = { ...section, id: newId(content.sections, section.type) };
                        setSections(insertAfter(content.sections, copy, section.id));
                        open(copy.id);
                      }}
                    />
                    <ConfirmButton
                      iconOnly
                      icon="trash"
                      label={t.remove}
                      question={t.confirmRemove(section.title)}
                      cancelLabel={t.cancel}
                      onConfirm={() => {
                        setSections(content.sections.filter((s) => s.id !== section.id));
                        open(null);
                      }}
                    />
                  </div>
                ) : null}
              </div>
              <h3>{section ? t.types[section.type].name : t.siteParts[part as keyof typeof t.siteParts]}</h3>
              {problem ? <Alert>{t.check(t.fields[problem.field] ?? problem.field)}</Alert> : null}
              {section ? (
                <>
                  {section.hidden ? <p className="muted">{t.hiddenHelp}</p> : null}
                  <SectionEditor
                    section={section}
                    content={content}
                    onChange={change}
                    onSection={(next) => setSections(content.sections.map((s) => (s.id === next.id ? next : s)))}
                  />
                </>
              ) : part && isSitePart(part) ? (
                <SiteEditor part={part} content={content} onChange={change} photos={teamPhotos} onPhoto={(photo) => setUploaded((old) => [...old, photo])} />
              ) : null}
            </div>
          ) : (
            <>
              {problem ? <Alert>{t.check(t.fields[problem.field] ?? problem.field)}</Alert> : null}
              <PartList sections={content.sections} onSections={setSections} onOpen={open} onAdd={() => setDialog("add")} onReadyMade={() => change({ sections: DEFAULT_WEBSITE_CONTENT.sections, menu: DEFAULT_WEBSITE_CONTENT.menu })} />
            </>
          )}
        </div>
        <div className="builder-main">
          <Tabs label={t.width} value={device} options={[{ value: "desktop", label: t.desktop }, { value: "phone", label: t.phone }]} onChange={setDevice} />
          <Preview content={content} teamPhotos={teamPhotos} courses={courses} notices={notices} device={device} selected={part} onSelect={open} />
        </div>
      </div>

      {dialog === "add" ? (
        <AddSection
          content={content}
          onClose={() => setDialog(null)}
          onAdd={(type) => {
            const added = newSection(content.sections, type);
            setSections([...content.sections, added]);
            open(added.id);
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === "leave" ? <LeaveQuestion onStay={() => setDialog(null)} onLeave={leave} /> : null}
      {dialog === "conflict" ? (
        <Modal title={t.conflictTitle} closeLabel={t.close} onClose={() => setDialog(null)}>
          <p>{t.conflictText}</p>
          <div className="modal-actions">
            <Button className="primary" onClick={() => { unsaved = null; onNewest(); }}>{t.loadNewest}</Button>
            <Button onClick={() => setDialog(null)}>{t.keepMine}</Button>
          </div>
        </Modal>
      ) : null}
    </Modal>
  );
}
