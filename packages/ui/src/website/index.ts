// The look of the public website, shared by the website itself and the preview
// in the Admin portal's website builder (REQ-LND-016, REQ-ADM-032). Styles:
// "@lms/ui/website.css". The imports name the .ts files: `next dev` reads this
// folder as source and cannot turn "./x.js" into "./x.ts".
export { Icon, Mark } from "./art.tsx";
export type { WebsiteIconName } from "./art.tsx";
export { coversFor } from "./covers.tsx";
export { formatDay, websiteLabels } from "./labels.ts";
export { ContactList, CourseGrid, Footer, Header, NoticeList, Team, hasPage } from "./parts.tsx";
export type { WebsiteFrame, WebsiteLink } from "./parts.tsx";
export { HomeSections, ServicesSections } from "./sections.tsx";
export type { SectionsProps } from "./sections.tsx";
