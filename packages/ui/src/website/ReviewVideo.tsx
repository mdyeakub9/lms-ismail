"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./art.tsx";
import { websiteLabels as t } from "./labels.ts";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * A review video (REQ-LND-018): its picture, and after a click the player in a
 * window over the page. Nothing is loaded from YouTube before that click.
 */
export function ReviewVideo({ videoId, name, still, children }: { videoId: string; name: string; still: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  // Checked right here, so nothing but an ID can reach the player address.
  const player = VIDEO_ID.test(videoId) ? (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`}
      title={t.videoOf(name)}
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-presentation"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    />
  ) : null;

  return (
    <>
      <button type="button" className="video-open" aria-label={t.playVideo(name)} onClick={() => setOpen(!still)}>
        {children}
        <span className="video-play"><Icon name="play" /></span>
      </button>
      {open ? (
        <dialog ref={dialog} className="video-window" aria-label={t.videoOf(name)} onClose={() => setOpen(false)}>
          <div className="video-window-head">
            <span>{name}</span>
            <button type="button" aria-label={t.close} onClick={() => dialog.current?.close()}><Icon name="close" /></button>
          </div>
          {player}
        </dialog>
      ) : null}
    </>
  );
}
