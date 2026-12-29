/** The front door. Every visit to the clean link is passed on to the app, which runs on its own machine. */
const ASLEEP = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>LightRank is asleep</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:24px;background:#0b0f2e;color:#fff;font:600 19px/1.5 system-ui"><h1 style="margin:0">LightRank is taking a nap</h1><p>LightRank is offline right now. Nothing is lost. Try again in a few minutes.</p>`;
export default {
  async fetch(req, env) {
    const url = new URL(req.url), headers = new Headers(req.headers);
    // Tells the app who is really visiting. The key proves the note came from here.
    headers.set("x-visitor", req.headers.get("cf-connecting-ip") || "");
    headers.set("x-visitor-key", env.FRONT_KEY || "");
    let res = null;
    try { res = await fetch(env.APP + url.pathname + url.search, { method: req.method, headers, body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer(), redirect: "manual" }); } catch { /* the machine is off */ }
    if (res && ![502, 503, 504].includes(res.status) && res.status < 520) return res;
    return url.pathname.startsWith("/api/") ? Response.json({ error: "LightRank is offline right now. Try again in a few minutes." }, { status: 503 }) : new Response(ASLEEP, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
  },
};
