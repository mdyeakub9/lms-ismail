import qrcode from "qrcode-generator";
import { useMemo } from "react";
import { text } from "../lib/messages.js";

/**
 * Draws a QR code in the browser (REQ-STU-010): the 2FA secret is never sent
 * to any other website to make the picture.
 */
export function QrCode({ value, size = 200 }: { value: string; size?: number }) {
  const cells = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const dark: [number, number][] = [];
    for (let r = 0; r < count; r++) for (let c = 0; c < count; c++) if (qr.isDark(r, c)) dark.push([c, r]);
    return { count, dark };
  }, [value]);
  const quiet = 4;
  const total = cells.count + quiet * 2;
  const path = cells.dark.map(([x, y]) => `M${x + quiet},${y + quiet}h1v1h-1z`).join("");
  return (
    <svg className="qr" width={size} height={size} viewBox={`0 0 ${total} ${total}`} role="img" aria-label={text.account.qrLabel} shapeRendering="crispEdges">
      <rect width={total} height={total} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}
