export interface ZoomHandle {
  dismiss: () => void;
  show: (link: HTMLAnchorElement, dir?: -1 | 1) => void;
}

export function attachZoom(
  dialog: HTMLDialogElement,
  selector: string,
  onOpen?: () => void
): ZoomHandle {
  const region = dialog.querySelector("div")!;
  let source: HTMLImageElement;
  let enlarged: HTMLImageElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let zoom: Animation | undefined;

  function openAnimation() {
    if (reduced.matches) return;
    zoom?.cancel();
    zoom = dialog.animate(
      [
        { opacity: 0, transform: "scale(0.96) translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 200, easing: "cubic-bezier(0.18, 0.75, 0.22, 1)", fill: "both" }
    );
    return zoom;
  }

  function closeAnimation() {
    if (reduced.matches) return;
    zoom?.cancel();
    zoom = dialog.animate(
      [
        { opacity: 1, transform: "none" },
        { opacity: 0, transform: "scale(0.97) translateY(4px)" },
      ],
      { duration: 140, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "both" }
    );
    return zoom;
  }

  function loadImage(a: HTMLAnchorElement, dir?: -1 | 1) {
    source = a.querySelector("img")!;
    // An arrow during dismissal changes the focus destination. Keep the
    // image already fading out in place until the dialog has closed.
    if (dialog.hasAttribute("data-closing")) return;
    enlarged = source.cloneNode() as HTMLImageElement;
    enlarged.loading = "eager";
    delete enlarged.dataset.developing;
    region.replaceChildren(enlarged);
    region.scrollTo(0, 0);
    if (dir && !reduced.matches) {
      enlarged.animate(
        [
          { opacity: 0.25, transform: `translateX(${dir * 14}px)` },
          { opacity: 1, transform: "none" },
        ],
        { duration: 170, easing: "cubic-bezier(0.18, 0.75, 0.22, 1)" }
      );
    }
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
  }

  for (const a of document.querySelectorAll<HTMLAnchorElement>(selector)) {
    a.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      loadImage(a);
      dialog.showModal();
      onOpen?.();
      openAnimation();
    });
  }
  function dismiss(event?: Event) {
    event?.preventDefault();
    if (!dialog.open || dialog.hasAttribute("data-closing")) return;
    dialog.dataset.closing = "";
    const finish = () => {
      zoom?.cancel();
      zoom = undefined;
      dialog.close();
      delete dialog.dataset.closing;
      source.closest("a")?.focus({ preventScroll: true });
      region.replaceChildren();
    };
    const animation = closeAnimation();
    if (animation) animation.finished.then(finish, finish);
    else finish();
  }
  dialog.addEventListener("cancel", dismiss);
  dialog.addEventListener("submit", dismiss);
  dialog.addEventListener("click", (event) => {
    if (
      event.target === dialog ||
      event.target === region ||
      (event.target === enlarged && dialog.id === "lightbox" && !dialog.hasAttribute("data-zoomed"))
    )
      dismiss(event);
  });
  return {
    dismiss,
    show(link: HTMLAnchorElement, dir?: -1 | 1) {
      if (dialog.open) loadImage(link, dir);
    },
  };
}
