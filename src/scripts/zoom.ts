export function attachZoom(dialog: HTMLDialogElement, selector: string) {
  const region = dialog.querySelector("div")!;
  let source: HTMLImageElement;
  let enlarged: HTMLImageElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let zoom: Animation | undefined;
  function move(closing: boolean) {
    if (reduced.matches || (closing && !zoom)) return;
    // Keep the dialog anchored even if the source is scrolled or clipped.
    // Reversing the same animation also handles Escape midway through opening.
    if (closing && zoom) {
      zoom.reverse();
      return zoom;
    }
    zoom = dialog.animate(
      [
        { opacity: 0, transform: "scale(0.975)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 180, easing: "cubic-bezier(.22,.7,.25,1)", fill: "both" }
    );
    return zoom;
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>(selector)) {
    a.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      source = a.querySelector("img")!;
      enlarged = source.cloneNode() as HTMLImageElement;
      enlarged.loading = "eager";
      delete enlarged.dataset.developing;
      region.replaceChildren(enlarged);
      dialog.showModal();
      region.scrollTo(0, 0);
      move(false);
      if (source.src !== a.href) {
        const original = new Image();
        original.src = a.href;
        const target = enlarged;
        original
          .decode()
          .then(() => {
            if (target.isConnected) target.src = original.src;
          })
          .catch(() => {
            /* Keep the preview. */
          });
      }
    });
  }
  function dismiss(event: Event) {
    event.preventDefault();
    if (dialog.hasAttribute("data-closing")) return;
    dialog.dataset.closing = "";
    const finish = () => {
      zoom?.cancel();
      zoom = undefined;
      dialog.close();
      delete dialog.dataset.closing;
      source.closest("a")?.focus({ preventScroll: true });
      region.replaceChildren();
    };
    const animation = move(true);
    if (animation) animation.finished.then(finish, finish);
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
