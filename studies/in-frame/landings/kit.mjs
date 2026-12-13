import { themeButton } from "../edition/view.mjs";
import { date, desc, esc, minutes, prettyDate, textBody, title } from "../edition/story.mjs";

// One published essay in this study. Nothing about its subject or the length
// of the headline belongs in the individual compositions.
export const latest = Object.freeze({
  title: esc(title),
  date: esc(date),
  prettyDate: esc(prettyDate),
  minutes,
  description: esc(desc),
  excerpt: esc(textBody.split("\n\n", 1)[0] || desc),
  href: "article.html",
});

export const theme = themeButton.replace(" hidden>", ">");
export const arrow = `<svg width="1em" height="1em" viewBox="0 0 20 20" fill="none" stroke="currentColor"
  stroke-width="1.6" aria-hidden="true"><path d="M2 10h15m-6-6 6 6-6 6"/></svg>`;
