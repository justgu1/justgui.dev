import { findCv } from "../../server/cv";
import { limited } from "../../server/rateLimit/limited";

// a borda guarda por 30 dias (a promoção limpa quando o arquivo muda);
// o navegador sempre confere se a cópia dele ainda vale
const CACHE_CONTROL = "public, max-age=0, s-maxage=2592000, must-revalidate";

export const GET = limited(
  { name: "cv", max: 5, windowSec: 60 },
  async ({ params, request }) => {
    const cv = await findCv(params.file ?? "");
    if (!cv) return new Response("Not found", { status: 404 });

    const headers = { ETag: cv.etag, "Cache-Control": CACHE_CONTROL };
    if (request.headers.get("if-none-match")?.includes(cv.etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(cv.bytes, {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Length": String(cv.bytes.byteLength),
      },
    });
  }
);
