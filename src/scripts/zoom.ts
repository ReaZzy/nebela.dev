export function attachZoom(dialog: HTMLDialogElement, selector: string) {
  const region = dialog.querySelector("div")!;
  let source: HTMLImageElement;
  let enlarged: HTMLImageElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let zoom: Animation | undefined;
  function move(closing: boolean) {
    zoom?.cancel();
    if (reduced.matches) return;
    const from = source.getBoundingClientRect();
    const to = enlarged.getBoundingClientRect();
    if (!to.width || !to.height || !from.width) return;
    const dx = from.left + from.width / 2 - to.left - to.width / 2;
    const dy = from.top + from.height / 2 - to.top - to.height / 2;
    const start = { transform: `translate(${dx}px,${dy}px) scale(${from.width / to.width})` };
    const end = { transform: "none" };
    zoom = enlarged.animate(closing ? [end, start] : [start, end], {
      duration: closing ? 145 : 245,
      easing: closing ? "ease-in" : "cubic-bezier(.16,.76,.21,1)",
      fill: "backwards",
    });
    return zoom;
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
      move(false);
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
    if (dialog.hasAttribute("data-closing")) return;
    dialog.dataset.closing = "";
    const finish = () => {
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
