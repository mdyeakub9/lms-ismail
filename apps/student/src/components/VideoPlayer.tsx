import { Button } from "@lms/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { text } from "../lib/messages.js";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const PLACES = 5;
const MOVE_EVERY_MS = 15_000;

/**
 * Lesson video with YouTube's privacy-enhanced player and a watermark that
 * changes place (REQ-STU-014, REQ-GLB-SEC-008). The player's own full-screen
 * and picture-in-picture are off, because they would leave the watermark
 * behind; our button enlarges the video and the watermark together.
 */
export function VideoPlayer({ videoId, title, watermark, links }: { videoId: string; title: string; watermark: string; /** Shown beside the full screen button. */ links: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(0);
  const [large, setLarge] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setPlace((p) => (p + 1) % PLACES), MOVE_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  // Leaving full screen with Escape or the phone's back gesture.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setLarge(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = () => {
    if (large) {
      if (document.fullscreenElement) void document.exitFullscreen();
      setLarge(false);
      return;
    }
    setLarge(true);
    // iPhones cannot put a page element in full screen; there the box fills the window instead.
    if (document.fullscreenEnabled) box.current?.requestFullscreen().catch(() => undefined);
  };

  // Checked right here, so nothing but an ID can reach the player address.
  if (!VIDEO_ID.test(videoId)) return null;
  return (
    <div ref={box} className={large ? "player player-large" : "player"}>
      <div className="video">
        {/* YouTube refuses to play without the page origin as referrer; only this frame sends it. */}
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&fs=0&playsinline=1`}
          title={text.lesson.videoTitle(title)}
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-presentation"
          allow="encrypted-media"
        />
        <span className={`watermark watermark-${place}`} aria-hidden="true">{watermark}</span>
      </div>
      <div className="player-bar">
        {large ? null : links}
        <Button className="player-toggle" onClick={toggle}>{large ? text.lesson.exitFullScreen : text.lesson.fullScreen}</Button>
      </div>
    </div>
  );
}
