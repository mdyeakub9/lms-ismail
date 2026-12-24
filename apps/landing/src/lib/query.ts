type Param = string | string[] | undefined;

/** A page number from the address bar; anything odd is page 1. */
export function pageOf(value: Param): number {
  return typeof value === "string" && /^[1-9][0-9]{0,4}$/.test(value) ? Number(value) : 1;
}

/** Search text from the address bar, within the API's limit. */
export function searchOf(value: Param): string {
  return typeof value === "string" ? value.trim().slice(0, 100) : "";
}

/** Link to a list page, leaving out what is default. */
export function listHref(path: string, page: number, q = ""): string {
  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** One line for search engines, cut at a word. */
export function excerpt(text: string, max = 160): string {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  return `${line.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}
