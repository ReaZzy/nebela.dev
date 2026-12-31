import type { D1Database, RateLimit } from "@cloudflare/workers-types";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { events, sources } from "../lib/readership.ts";
import { dashboard } from "./dashboard.ts";

export interface Env {
  ASSETS: { fetch(request: Request | string): Promise<Response> };
  READINGS: D1Database;
  READ_LIMIT: RateLimit;
  ACCESS_TEAM?: string;
  ACCESS_AUD?: string;
  STATS_PREVIEW?: string;
}

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
function status(code: number) {
  return new Response(null, { status: code, headers: privateHeaders });
}

let keys: ReturnType<typeof createRemoteJWKSet> | undefined;
let issuer: string;
async function authorized(request: Request, env: Env) {
  const url = new URL(request.url);
  if (env.STATS_PREVIEW === "local" && url.protocol === "http:" && url.hostname === "127.0.0.1")
    return true;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  const { ACCESS_TEAM: team, ACCESS_AUD: audience } = env;
  if (!team || !audience || !token || !/^[a-z0-9-]+$/.test(team)) return false;
  const domain = `https://${team}.cloudflareaccess.com`;
  if (!keys || issuer !== domain) {
    issuer = domain;
    keys = createRemoteJWKSet(new URL("/cdn-cgi/access/certs", issuer));
  }
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: domain,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat"],
    });
    return payload.type === "app" && typeof payload.email === "string" && !!payload.email;
  } catch {
    return false;
  }
}

// The bundled feed contains the full list of published articles. Keep just the
// titles in memory, so an arbitrary client-supplied slug cannot create a D1 row.
let posts: Map<string, string> | undefined;
async function catalogue(env: Env) {
  if (!posts) {
    const response = await env.ASSETS.fetch("https://nebela.dev/feed.json");
    if (!response.ok) throw new Error("Missing article catalogue");
    const { items } = (await response.json()) as { items: { url: string; title: string }[] };
    posts = new Map(items.map((item) => [new URL(item.url).pathname.split("/")[2], item.title]));
  }
  return posts;
}
async function record(request: Request, env: Env) {
  const h = request.headers;
  if (request.method !== "POST") return status(405);
  if (
    h.get("Origin") !== new URL(request.url).origin ||
    (h.has("Sec-Fetch-Site") && h.get("Sec-Fetch-Site") !== "same-origin")
  )
    return status(403);
  if (h.get("DNT") === "1" || h.get("Sec-GPC") === "1") return status(204);
  if (new URL(request.url).search) return status(400);
  if (h.get("Content-Type") !== "application/json") return status(415);
  const size = Number(h.get("Content-Length"));
  if (!size || size > 512 || h.has("Content-Encoding")) return status(413);
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== "object") return status(400);
  const { slug, event, source } = data;
  const attributed = event === "opens" && sources.includes(source);
  if (Object.keys(data).length !== (attributed ? 3 : 2)) return status(400);
  if (!events.includes(event) || !(await catalogue(env)).has(slug)) return status(400);

  // Share one allowance across readers at this edge location. Never key it by IP.
  const { success } = await env.READ_LIMIT.limit({ key: "readership" });
  if (!success) return status(429);
  // The column comes from the fixed event list. Only UTC day and article identify a row.
  const increment = env.READINGS.prepare(
    `INSERT INTO readership(day, slug, ${event}) VALUES (date('now'), ?, 1)
     ON CONFLICT(day, slug) DO UPDATE SET ${event} = ${event} + 1`
  ).bind(slug);
  if (attributed) {
    // One D1 transaction keeps the two open counts consistent on failure.
    const traffic = env.READINGS.prepare(
      `INSERT INTO traffic_sources(day, slug, source, opens) VALUES (date('now'), ?, ?, 1)
       ON CONFLICT(day, slug, source) DO UPDATE SET opens = opens + 1`
    ).bind(slug, source);
    await env.READINGS.batch([increment, traffic]);
  } else {
    await increment.run();
  }
  return status(204);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/read") return await record(request, env);
      if (url.pathname === "/stats" || url.pathname === "/stats/") {
        if (request.method !== "GET") return status(405);
        if (!(await authorized(request, env))) return status(403);
        const html = await dashboard(env.READINGS, await catalogue(env), url);
        return new Response(html, {
          headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8" },
        });
      }
      return env.ASSETS.fetch(request);
    } catch {
      return status(503);
    }
  },
};
