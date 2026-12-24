import { CoverPhoto } from "@lms/ui";
import type { ReactNode } from "react";
import { Link } from "../lib/router.js";

/** A course in a list: cover photo, title, and what the page adds. Without `href` it cannot be opened. */
export function CourseCard({ id, title, href, children }: { id: string; title: string; href?: string; children: ReactNode }) {
  return (
    <li className={href ? "course-card" : "course-card course-card-off"}>
      <CoverPhoto seed={id} />
      <div className="course-card-body">
        <h2>{href ? <Link href={href}>{title}</Link> : title}</h2>
        {children}
      </div>
    </li>
  );
}
