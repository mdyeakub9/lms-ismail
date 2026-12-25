import { getVideoPicture } from "../../../lib/api";

// REQ-LND-018: the pictures of review videos come from this website, so a visitor's
// browser asks YouTube for nothing before the visitor plays a video.
export async function GET(_request: Request, { params }: RouteContext<"/review-pictures/[id]">) {
  const picture = await getVideoPicture((await params).id);
  if (!picture) return new Response(null, { status: 404 });
  return new Response(picture, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600" } });
}
