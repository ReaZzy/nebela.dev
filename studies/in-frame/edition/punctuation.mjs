// Keep prose intact without adding invisible characters to button labels or code.
export function keepPunctuation(html) {
  return html.replace(/<(p|h[1-6]|figcaption)\b[^>]*>[\s\S]*?<\/\1>/gi, (block) =>
    block
      // An atomic inline control can break away from the comma following it.
      .replace(
        /(<(button|a)\b[^>]*>(?:(?!<\/\2>)[\s\S])*<\/\2>)([.,!?;:…\p{Pe}\p{Pf}]+)/gu,
        '<span class="keep-punctuation">$1$3</span>'
      )
      .replace(/<code\b[^>]*>[\s\S]*?<\/code>|<[^>]+>|[^<]+/g, (text) => {
        if (text.startsWith("<")) return text;
        return text
          .replace(/ (?=(?:[—–·&/]|&amp;)\s)/g, "\u00a0")
          .replace(/\b[a-z]+-[a-z]+\b/gi, (word) =>
            word.length <= 16 ? '<span class="keep-punctuation">' + word + "</span>" : word
          );
      })
  );
}
