import { Message } from "../components/site";
import { t } from "../lib/messages";

export default function NotFound() {
  return <Message title={t.notFoundTitle} text={t.notFound} />;
}
