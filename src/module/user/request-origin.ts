import "server-only";

export function isSameOriginRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site" || site === "same-site") return false;

  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (source) {
    if (!URL.canParse(source)) return false;
    const origin = new URL(source);
    const target = new URL(request.url);
    const host = request.headers.get("host") ?? target.host;
    const protocol = process.env.NODE_ENV === "production" ? "https:" : target.protocol;
    return origin.host === host && origin.protocol === protocol;
  }

  return site === "same-origin" || (request.method === "GET" && site === "none");
}
