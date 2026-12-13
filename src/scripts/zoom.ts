export function attachZoom(dialog: HTMLDialogElement, selector: string) {
  const region = dialog.querySelector("div")!;
  let source: HTMLImageElement;
  let enlarged: HTMLImageElement;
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
    dialog.close();
    source.closest("a")?.focus({ preventScroll: true });
    region.replaceChildren();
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
