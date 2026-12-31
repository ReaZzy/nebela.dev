// Only these counters can be incremented, once per document per counter.
export const events = [
  "opens",
  "started",
  "halfway",
  "finished",
  "pdf",
  "epub",
  "markdown",
] as const;
export type Metric = (typeof events)[number];

export const sources = [
  "Direct / unknown",
  "Internal",
  "Hacker News",
  "LinkedIn",
  "X",
  "Reddit",
  "GitHub",
  "Search",
  "Bluesky",
  "Mastodon",
  "Newsletter",
  "RSS",
  "Other",
] as const;
type Source = (typeof sources)[number];

// Never return a URL, hostname or custom campaign value.
export function sourceFor(url: URL, referrer: string): Source {
  const tag = url.searchParams.get("utm_source")?.trim().toLowerCase();
  if (tag) {
    if (["hn", "hackernews", "hacker-news"].includes(tag)) return "Hacker News";
    if (["twitter", "x.com"].includes(tag)) return "X";
    if (["email", "mail"].includes(tag)) return "Newsletter";
    return sources.find((name) => name.toLowerCase() === tag) ?? "Other";
  }
  if (!referrer) return "Direct / unknown";
  let from: URL;
  try {
    from = new URL(referrer);
  } catch {
    return "Other";
  }
  if (from.origin === url.origin) return "Internal";
  const matches = (...domains: string[]) =>
    domains.some((domain) => from.hostname === domain || from.hostname.endsWith("." + domain));
  if (matches("news.ycombinator.com")) return "Hacker News";
  if (matches("linkedin.com", "lnkd.in")) return "LinkedIn";
  if (matches("x.com", "t.co", "twitter.com")) return "X";
  if (matches("reddit.com", "redd.it")) return "Reddit";
  if (matches("github.com")) return "GitHub";
  if (matches("bsky.app")) return "Bluesky";
  if (matches("mastodon.social")) return "Mastodon";
  if (
    matches("google.com", "bing.com", "duckduckgo.com", "search.brave.com", "ecosia.org") ||
    /^(www\.)?google\.[a-z]{2}(\.[a-z]{2})?$/.test(from.hostname)
  )
    return "Search";
  return "Other";
}
