import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "../../lib/api";
import { t } from "../../lib/messages";
import { excerpt } from "../../lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await getContent();
  return { title: t.about, ...(about ? { description: excerpt(about) } : {}) };
}

// REQ-LND-012. Without an about text there is no such page.
export default async function AboutPage() {
  const content = await getContent();
  if (!content.about) notFound();
  return (
    <article className="wrap page narrow">
      <h1>{t.aboutTitle(content.siteName)}</h1>
      <p className="plain">{content.about}</p>
    </article>
  );
}
