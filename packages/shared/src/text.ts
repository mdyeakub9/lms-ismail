import { z } from "zod";

// Plain-text building blocks for request schemas (REQ-GLB-SEC-006).

/** True when the text has a control character; tab and line feed are allowed only when `multiLine`. */
export function hasControlChars(text: string, multiLine: boolean): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x7f) return true;
    if (code < 0x20 && !(multiLine && (code === 0x09 || code === 0x0a))) return true;
  }
  return false;
}

/** One line of text (titles), trimmed. */
export const singleLine = (min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .refine((s) => !hasControlChars(s, false));

/** Plain text with line breaks (descriptions, notes), trimmed. */
export const multiLine = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\r\n?/g, "\n").trim())
    .pipe(
      z
        .string()
        .max(max)
        .refine((s) => !hasControlChars(s, true)),
    );
