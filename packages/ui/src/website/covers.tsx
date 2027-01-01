import { PHOTOS } from "../photos/covers.ts";
import { steadyIndex } from "../steady.ts";
import { Credits } from "./photos.tsx";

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

/** What a course needs for its cover: the link to its own picture is null when it has none (REQ-LND-070). */
type CoverOf = { id: string; coverUrl: string | null };

/** The covers of one list: a course's own picture, otherwise a photo. And the names of the photographers, as the photos' licence asks. */
export function coversFor(courses: readonly CoverOf[]) {
  const photos = pick(courses.map((course) => course.id));
  const shown = photos.filter((_, i) => !courses.at(i)?.coverUrl);
  return {
    covers: photos.map((photo, i) => {
      const own = courses.at(i)?.coverUrl;
      // A picture that cannot be loaded leaves the plain cover behind it.
      if (own) return <div key={i} className="cover" aria-hidden="true"><img src={own} alt="" /></div>;
      return <div key={i} className={`cover photo-${photo}`} aria-hidden="true" />;
    }),
    credits: <Credits of={PHOTOS.filter((_, photo) => shown.includes(photo))} />,
  };
}
