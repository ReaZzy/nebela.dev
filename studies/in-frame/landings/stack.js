const pile = $(".prints", root),
  photoPair = $(".pair", root),
  printButtons = $$(".printPhoto", root);
// A card, its typed landscape and the first frame in the album share one negative.
const preserved = places.map((p) => linkFor(p.id, true));
let dragged = false,
  swipeStart = null;
function paperGrain() {
  const tile = draw(4, 4);
  bayer.forEach((v, i) => {
    const g = 17 * v;
    tile.fillStyle = "rgb(" + g + " " + g + " " + g + ")";
    tile.fillRect(i & 3, i >> 2, 1, 1);
  });
  pile.style.setProperty("--paper-dots", "url(" + tile.canvas.toDataURL() + ")");
}
paperGrain();
for (const card of printButtons) {
  const img = new Image();
  img.draggable = false;
  img.alt = "";
  card.append(img);
}
function contactPrint() {
  // A direct reader or gallery visit doesn't need the three home cards.
  if (!isUp()) return;
  printButtons.forEach((card, i) => {
    const j = placeIndex(i + pick),
      p = places[j],
      thumb = $("img", card);
    card.toggleAttribute("data-front", i === 0);
    const name = i === 0 ? "Open the original photograph of " : "Show ";
    const button = card.parentElement;
    button.setAttribute("aria-label", name + p.name);
    button.title = name + p.name;
    thumb.dataset.photo = p.id;
    if (thumb.getAttribute("src") !== preserved[j]) thumb.src = preserved[j];
    thumb.style.objectPosition = "50% " + p.pos + "%";
  });
}

// Start the shuffle from the live positions of the prints.
const printMoves = new WeakMap();
function printSnapshot(next) {
  if (closeup || !motionOK()) return;
  return printButtons.map((card, i) => {
    const id = placeIndex(pick + i),
      style = getComputedStyle(card);
    let echo;
    if (placeIndex(id - next) >= printButtons.length) {
      echo = card.cloneNode(true);
      echo.ariaHidden = true;
      echo.inert = true;
      echo.tabIndex = -1;
    }
    return {
      echo,
      id,
      left: card.offsetLeft,
      top: card.offsetTop,
      transform: style.transform,
      filter: style.filter,
      paper: style.backgroundColor,
      width: card.offsetWidth,
    };
  });
}
function shufflePrints(before, dir) {
  if (!before) return;
  const stride = before[1].left - before[0].left;
  printButtons.forEach((card, i) => {
    printMoves.get(card)?.cancel();
    const seen = before.find((c) => c.id === placeIndex(pick + i));
    const dx = seen ? seen.left - card.offsetLeft : -dir * stride;
    const target = getComputedStyle(card);
    const start = seen
      ? "translateX(" + dx + "px) " + seen.transform
      : "translate(" + dx + "px, 2px) scale(.83) rotate(" + (dir > 0 ? 2 : 0) + "deg)";
    const end = target.transform;
    const frames = [
      {
        transform: start,
        filter: seen?.filter || "brightness(.66)",
        backgroundColor: seen?.paper || "#b5bab1",
      },
      {
        transform:
          "translate(" +
          round(dx * 0.35) +
          "px," +
          (i === 0 ? -3 : 1.5) +
          "px) rotate(" +
          ((i - 1) * 6 - dir * 2) +
          "deg)",
        offset: 0.52,
      },
      { transform: end, filter: target.filter, backgroundColor: target.backgroundColor },
    ];
    const task = artistMotion(card, frames, 225 + 14 * i, {
      easing: "cubic-bezier(.27,.05,.22,1)",
    });
    printMoves.set(card, task);
  });
  for (const card of before) {
    if (!card.echo) continue;
    const el = card.echo;
    pile.append(el);
    el.style.cssText =
      "position:absolute;inset:auto;left:" +
      card.left +
      "px;top:" +
      card.top +
      "px;margin:0;pointer-events:none;transform:" +
      card.transform +
      ";filter:" +
      card.filter +
      ";z-index:5";
    const m = artistMotion(
      el,
      [
        { transform: card.transform, opacity: 1, zIndex: 5 },
        {
          transform:
            "translate(" + -dir * card.width * 0.25 + "px,5px) rotate(" + -dir * 17 + "deg)",
          opacity: 1,
          offset: 0.34,
          zIndex: 5,
        },
        {
          transform:
            "translate(" +
            dir * card.width * 0.29 +
            "px,9px) scale(.89) rotate(" +
            -dir * 9 +
            "deg)",
          opacity: 0.4,
          offset: 0.75,
          zIndex: -1,
        },
        {
          transform: "translateX(" + dir * card.width * 0.53 + "px) scale(.78)",
          opacity: 0,
          zIndex: -1,
        },
      ],
      211,
      { easing: "cubic-bezier(.33,.09,.28,1)" }
    );
    m.finished.then(
      () => el.remove(),
      () => el.remove()
    );
  }
}
pile.onpointerdown = (e) => {
  if (e.button !== 0 || !e.isPrimary) return;
  dragged = false;
  e.target.setPointerCapture?.(e.pointerId);
  swipeStart = { start: e.clientX, id: e.pointerId };
};
pile.onpointermove = (e) => {
  if (!swipeStart || swipeStart.id !== e.pointerId || !e.buttons || dragged) return;
  const distance = e.clientX - swipeStart.start;
  if (Math.abs(distance) > 26) {
    dragged = true;
    stepPlace(distance < 0 ? 1 : -1);
  }
};
pile.onpointercancel = pile.onpointerup = () => {
  swipeStart = null;
};
printButtons.forEach(
  (card, i) =>
    (card.parentElement.onclick = (e) => {
      if (dragged && e.detail) {
        dragged = false;
        return;
      }
      if (!i) album();
      else stepPlace(i);
    })
);
// A held Return key should select once, just like holding a pointer.
root.addEventListener("keydown", (e) => {
  if (
    e.repeat &&
    (e.key === "Enter" || e.key === " ") &&
    e.target.closest(".pair button, #prevPlace, #nextPlace")
  )
    e.preventDefault();
});
photoPair.onkeydown = (e) => {
  let s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!s) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.repeat) return;
  stepPlace(s);
  printButtons[0].parentElement.focus({ preventScroll: true });
};
