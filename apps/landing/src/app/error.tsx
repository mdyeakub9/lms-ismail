"use client";

import { t } from "../lib/messages";

// Shows no internal detail (REQ-LND-008).
export default function ErrorPage() {
  return (
    <div className="wrap page message">
      <h1>{t.unavailableTitle}</h1>
      <p className="muted">{t.unavailable}</p>
      <button className="btn btn-primary" type="button" onClick={() => window.location.reload()}>{t.retry}</button>
    </div>
  );
}
