import type { Metadata } from "next";
import { Team, hasPage } from "@lms/ui/website";
import { notFound } from "next/navigation";
import { getContent, getTeamPhotos } from "../../lib/api";
import { t } from "../../lib/messages";
import { excerpt } from "../../lib/query";

export async function generateMetadata(): Promise<Metadata> {
  const { team } = await getContent();
  return { title: t.teamTitle, description: team.text ? excerpt(team.text) : t.teamIntro };
}

// REQ-LND-020. Without a member there is no such page.
export default async function TeamPage() {
  const content = await getContent();
  if (!hasPage(content, "team")) notFound();
  return <Team content={content} photos={await getTeamPhotos()} />;
}
