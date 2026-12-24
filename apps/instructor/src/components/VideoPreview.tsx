import { text } from "../lib/messages.js";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * Lesson video preview with YouTube's privacy-enhanced player (REQ-INS-012,
 * REQ-GLB-004). Only a checked 11-character ID ever goes into the address.
 * YouTube refuses to play without the page origin as referrer, so this frame
 * alone sends the origin (never the full address); everything else in the
 * portal sends no referrer at all.
 */
export function VideoPreview({ videoId, title }: { videoId: string; title: string }) {
  // Checked right here, so nothing but an ID can reach the player address.
  if (!VIDEO_ID.test(videoId)) return null;
  return (
    <div className="video">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`}
        title={text.course.videoTitle(title)}
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        loading="lazy"
      />
    </div>
  );
}
