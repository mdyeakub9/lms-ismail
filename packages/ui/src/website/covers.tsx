import { PHOTOS } from "../photos/covers.ts";
import { steadyIndex } from "../steady.ts";
import { websiteLabels as t } from "./labels.ts";

/**
 * A photo for each course of a list. A course gets the same one as in the
 * Student portal, or the next free one when the list already shows it.
 */
function pick(ids: readonly string[]): number[] {
  const used: number[] = [];
  for (const id of ids) {
    let photo = steadyIndex(id, PHOTOS.length);
    const round = used.slice(used.length - (used.length % PHOTOS.length));
    while (round.includes(photo)) photo = (photo + 1) % PHOTOS.length;
    used.push(photo);
  }
  return used;
}

/** The photos for the courses of one list, and the names of the photographers, as the photos' licence asks. */
export function coversFor(ids: readonly string[]) {
  const photos = pick(ids);
  const credits = PHOTOS.filter((_, photo) => photos.includes(photo));
  return {
    covers: photos.map((photo, i) => <div key={i} className={`cover photo-${photo}`} aria-hidden="true" />),
    credits: (
      <p className="credits">
        {t.photos}{" "}
        {credits.map((credit) => <span key={credit.href}><a href={credit.href}>{credit.by}</a>, </span>)}
        <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
      </p>
    ),
  };
}
