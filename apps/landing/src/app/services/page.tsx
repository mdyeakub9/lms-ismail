import type { Metadata } from "next";
import { ServicesSections, hasPage } from "@lms/ui/website";
import { notFound } from "next/navigation";
import { PageLink, VideoPicture } from "../../components/site";
import { getContent } from "../../lib/api";
import { loginUrl, registerUrl } from "../../lib/config";
import { t } from "../../lib/messages";

export async function generateMetadata(): Promise<Metadata> {
  const { sections } = await getContent();
  const text = sections.find((section) => section.type === "services")?.text;
  return { title: t.services, ...(text ? { description: text } : {}) };
}

// REQ-LND-020. Without a services section there is no such page.
export default async function ServicesPage() {
  const content = await getContent();
  if (!hasPage(content, "services")) notFound();
  return (
    <ServicesSections
      content={content}
      courses={[]}
      notices={[]}
      Link={PageLink}
      VideoPicture={VideoPicture}
      loginUrl={loginUrl()}
      registerUrl={registerUrl()}
    />
  );
}
