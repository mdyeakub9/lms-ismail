import type { Metadata } from "next";
import { ContactList, hasContact } from "@lms/ui/website";
import { notFound } from "next/navigation";
import { PageHead } from "../../components/site";
import { getContent } from "../../lib/api";
import { t } from "../../lib/messages";

export const metadata: Metadata = { title: t.contact, description: t.contactIntro };

// REQ-LND-012. Without contact details there is no such page.
export default async function ContactPage() {
  const content = await getContent();
  if (!hasContact(content)) notFound();
  return (
    <div className="wrap page narrow">
      <PageHead title={t.contactTitle} intro={t.contactIntro} />
      <ContactList content={content} />
    </div>
  );
}
