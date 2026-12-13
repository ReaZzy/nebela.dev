const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Measure after showModal so the same gesture works for both scrollable drawings
// and fitted photographs. Only the image moves, never the document behind it.
export function attachZoom(dialog: HTMLDialogElement, selector: string) {
  const region = dialog.querySelector("div")!;
  let source: HTMLImageElement;
  let enlarged: HTMLImageElement;
  let closing = false;
  function zoom(reverse: boolean) {
    if (reduced.matches) return;
    const a = source.getBoundingClientRect();
    const b = enlarged.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const dx = a.x - b.x + (a.width - b.width) / 2;
    const dy = a.y - b.y + (a.height - b.height) / 2;
    const scale = Math.min(a.width / b.width, a.height / b.height);
    return enlarged.animate(
      [
        { transform: "translate(" + dx + "px," + dy + "px) scale(" + scale + ")", opacity: 0.4 },
        { transform: "none", opacity: 1 },
      ],
      {
        duration: reverse ? 155 : 230,
        direction: reverse ? "reverse" : "normal",
        easing: reverse ? "ease-in" : "cubic-bezier(.18,.75,.22,1)",
      }
    );
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>(selector)) {
    a.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      source = a.querySelector("img")!;
      enlarged = source.cloneNode() as HTMLImageElement;
      enlarged.loading = "eager";
      region.replaceChildren(enlarged);
      dialog.showModal();
      region.scrollTo(0, 0);
      zoom(false);
      if (source.src !== a.href) {
        const original = new Image();
        original.src = a.href;
        const target = enlarged;
        original
          .decode()
          .then(() => {
            target.src = original.src;
          })
          .catch(() => {
            /* Keep the preview. */
          });
      }
    });
  }
  function dismiss(event: Event) {
    event.preventDefault();
    if (closing) return;
    closing = true;
    const finish = () => {
      dialog.close();
      source.closest("a")?.focus({ preventScroll: true });
      closing = false;
      region.replaceChildren();
    };
    const animation = zoom(true);
    if (animation) animation.onfinish = animation.oncancel = finish;
    else finish();
  }
  dialog.addEventListener("cancel", dismiss);
  dialog.addEventListener("submit", dismiss);
  dialog.addEventListener("click", (event) => {
    if (
      event.target === dialog ||
      event.target === region ||
      (event.target === enlarged && dialog.id === "lightbox")
    )
      dismiss(event);
  });
}
