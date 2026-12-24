import "@fontsource-variable/figtree/wght.css";
import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Footer, Header } from "../components/site";
import { getContent } from "../lib/api";
import { siteUrl } from "../lib/config";
import { t } from "../lib/messages";
import "./globals.css";

/** Titles and descriptions from the published texts (REQ-LND-014). */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const content = await getContent();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: content.seoTitle, template: `%s | ${content.siteName}` },
    description: content.seoDescription || null,
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Rendered per visit: the scripts need this visit's nonce (REQ-LND-015).
  await connection();
  const content = await getContent();
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#content">{t.skip}</a>
        <Header content={content} />
        <main id="content">{children}</main>
        <Footer content={content} />
      </body>
    </html>
  );
}
