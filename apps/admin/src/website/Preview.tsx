import { parseYouTubeVideoId, type PublicCourseListItem, type PublicNotice, type TeamPhoto, type WebsiteContent } from "@lms/shared";
import { Footer, Header, HomeSections, Team, type WebsiteLink } from "@lms/ui/website";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { websiteText as t } from "../lib/messages.js";
import { useSession } from "../lib/session.js";
import previewCss from "./preview.css?url&no-inline";

// The home page as visitors would see the draft (REQ-ADM-032), or the team page
// while the team is edited (REQ-ADM-036). It is drawn into
// an empty frame of this portal, so the website's styles and screen widths apply
// without mixing with the portal's own, and the website itself is never framed.

const FRAME = `<!doctype html><html lang="en"><head><link rel="stylesheet" href="${previewCss}"></head><body></body></html>`;
const WIDTH = { desktop: 1280, phone: 390 } as const;
export type Device = keyof typeof WIDTH;

const PreviewLink: WebsiteLink = ({ href, className, children }) => <a href={href} className={className}>{children}</a>;

/** The picture of a review video, as soon as its link is complete (REQ-ADM-034). */
function VideoPicture({ videoId: link }: { videoId: string }) {
  const { api } = useSession();
  const id = parseYouTubeVideoId(link);
  const [picture, setPicture] = useState<{ id: string; src: string } | null>(null);
  useEffect(() => {
    if (!id) return;
    let active = true;
    api.picture(`/admin/website/videos/${id}/picture`).then(
      (src) => active && setPicture({ id, src }),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [api, id]);
  return picture && picture.id === id ? <img src={picture.src} alt="" /> : null;
}

/** Links do nothing here; a click only chooses the part. */
const stopLink = (event: MouseEvent) => {
  if ((event.target as Element).closest("a")) event.preventDefault();
};

export function Preview({
  content,
  teamPhotos,
  courses,
  notices,
  device,
  selected,
  onSelect,
}: {
  content: WebsiteContent;
  teamPhotos: readonly TeamPhoto[];
  courses: PublicCourseListItem[];
  notices: PublicNotice[];
  device: Device;
  selected: string | null;
  onSelect: (part: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  /** A click in the preview chose this part, so it is in view already. */
  const clicked = useRef<string | null>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!body) return;
    const part = [...body.querySelectorAll("[data-part]")].find((element) => element.getAttribute("data-part") === selected);
    if (!part) return;
    part.setAttribute("data-selected", "");
    if (clicked.current !== selected) part.scrollIntoView({ block: "nearest" });
    clicked.current = null;
    return () => part.removeAttribute("data-selected");
  }, [body, selected]);

  const width = WIDTH[device];
  const scale = Math.min(1, size.width / width);

  return (
    <div className="preview" ref={box}>
      <iframe
        title={t.preview}
        srcDoc={FRAME}
        onLoad={(event) => setBody(event.currentTarget.contentDocument?.body ?? null)}
        style={{ width, height: scale > 0 ? size.height / scale : 0, transform: `translateX(${(size.width - width * scale) / 2}px) scale(${scale})` }}
      />
      {body
        ? createPortal(
            <div
              className={`site theme-${content.theme}`}
              onAuxClickCapture={stopLink}
              onClickCapture={(event) => {
                stopLink(event);
                const part = (event.target as Element).closest("[data-part]")?.getAttribute("data-part");
                if (!part) return;
                clicked.current = part;
                onSelect(part);
              }}
            >
              <Header content={content} Link={PreviewLink} loginUrl="#" registerUrl="#" />
              <main>
                {selected === "team" ? <Team content={content} photos={teamPhotos} emptyText={t.emptyTeam} /> : (
                  <HomeSections
                    content={content}
                    courses={courses}
                    notices={notices}
                    Link={PreviewLink}
                    VideoPicture={VideoPicture}
                    still
                    loginUrl="#"
                    registerUrl="#"
                    emptyText={(section) => t.emptySection[section.type]}
                  />
                )}
              </main>
              <Footer content={content} Link={PreviewLink} />
            </div>,
            body,
          )
        : null}
    </div>
  );
}
