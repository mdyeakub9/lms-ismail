import type { WebsitePhoto } from "@lms/shared";
import { PHOTOS } from "../photos/covers.ts";
import { websiteLabels as t } from "./labels.ts";

// The photos an admin can choose from (REQ-LND-019). The files are backgrounds
// in website.css, as the website's CSP allows no inline style="". Details: photos/CREDITS.md.

type Credit = { by: string; href: string };

/** The photographers their licence (CC BY 2.0) asks us to name. The photo of Deoband is in the public domain. */
const CREDITS: Record<WebsitePhoto, Credit | undefined> = {
  deoband: undefined,
  quran: { by: "Melissa Wall", href: "https://www.flickr.com/photos/melissawall/7225866440" },
  pen: { by: "Leslie Richards", href: "https://www.flickr.com/photos/14052937@N04/15064250645" },
  iwan: { by: "A.Davey", href: "https://www.flickr.com/photos/adavey/4945869031" },
  gate: { by: "Sammy Six", href: "https://www.flickr.com/photos/sammysix/15800641495" },
  courtyard: PHOTOS.at(0),
  books: PHOTOS.at(1),
  tiles: PHOTOS.at(2),
  library: PHOTOS.at(3),
};

export function Photo({ name, className }: { name: WebsitePhoto; className: string }) {
  return <div className={`${className} is-${name}`} aria-hidden="true" />;
}

/** Nothing when no photographer has to be named. */
export function Credits({ of }: { of: readonly (Credit | undefined)[] }) {
  const credits = [...new Map(of.flatMap((credit) => (credit ? [[credit.href, credit] as const] : []))).values()];
  if (credits.length === 0) return null;
  return (
    <p className="credits">
      {t.photos}{" "}
      {credits.map((credit) => <span key={credit.href}><a href={credit.href}>{credit.by}</a>, </span>)}
      <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>
    </p>
  );
}

export const creditsFor = (photos: readonly WebsitePhoto[]) => photos.map((photo) => CREDITS[photo]);
