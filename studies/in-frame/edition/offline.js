// WebKit can navigate away instead of saving a relative file: URL.
// Materialise a local download only on first use. Hosted pages and the
// portable edition already have directly downloadable links.
if (location.protocol === "file:") {
  const links = document.querySelectorAll(
    'a[download][href="essay.epub"],a[download][href="essay.pdf"],a[download][href="maksym-nebela-cv.pdf"]'
  );
  for (const link of links) {
    const file = link.getAttribute("href");
    link.addEventListener(
      "click",
      (event) => {
        if (event.defaultPrevented || link.getAttribute("href") !== file) return;
        event.preventDefault();
        const source = document.createElement("script");
        source.src = file + ".js";
        source.onload = source.onerror = () => {
          source.remove();
          link.click();
        };
        document.head.append(source);
      },
      { once: true }
    );
  }
}
