(() => {
  const root = document.documentElement;
  const get = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const cards = all("article");
  const byID = new Map(cards.map((card) => [card.dataset.design, card]));
  const frame = get("iframe");
  const dialog = get("dialog");
  const chooser = get("#choose");
  const key = "nebela/landing-shortlist/2";
  const editor = get("#titleRow");
  const field = get("#tryTitle");
  const edit = get("#type");
  const saved = new Set();
  let active,
    scene,
    filter = "current",
    original = false,
    ready = false;
  try {
    for (const id of JSON.parse(localStorage.getItem(key) || "[]")) if (byID.has(id)) saved.add(id);
  } catch {
    // The shortlist also works in a file viewer with storage disabled.
  }
  function pressed(node, value) {
    node.setAttribute("aria-pressed", String(value));
  }
  function refresh() {
    for (const card of cards) {
      const isSaved = saved.has(card.dataset.design);
      card.hidden =
        filter === "current"
          ? !card.hasAttribute("data-scene")
          : filter === "saved"
            ? !isSaved
            : filter === "pair"
              ? !card.hasAttribute("data-pair")
              : !["all", card.dataset.group].includes(filter);
      const star = card.querySelector(".save");
      pressed(star, isSaved);
      star.title = isSaved ? "Remove from shortlist" : "Save to shortlist";
    }
    for (const option of chooser.options)
      option.hidden = byID.get(option.value).hidden && option.value !== active;
    get('[data-filter="saved"] span').textContent = saved.size;
    for (const button of all("[data-filter]")) pressed(button, button.dataset.filter === filter);
    get(".empty").hidden = !cards.every((card) => card.hidden);
    pressed(get("#keep"), saved.has(active));
    get("#keep").title = saved.has(active) ? "Remove from shortlist" : "Save to shortlist";
  }
  function toggle(id) {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {}
    refresh();
  }
  function setView(size, tone) {
    root.dataset.size = size;
    root.dataset.tone = tone;
    for (const button of all("button[data-size]")) pressed(button, button.dataset.size === size);
    for (const img of all("[data-plate]"))
      img.src = "previews/" + img.dataset.plate + "-" + size + "-" + tone + ".webp";
    get("#theme").title = "Show " + (tone === "dark" ? "light" : "dark") + " previews";
    get("#device").title = "Show " + (size === "mobile" ? "desktop" : "phone") + " layout";
  }
  function tryTitle() {
    const value = field.value.trim();
    edit.toggleAttribute("data-active", !!value);
    get("#titleRow button").disabled = !value;
    if (ready && !original)
      frame.contentWindow.postMessage({ from: "covers", action: "title", value }, "*");
  }
  function toggleEditor(visible) {
    editor.hidden = !visible;
    edit.setAttribute("aria-expanded", String(visible));
    if (visible) {
      field.focus();
      field.select();
    }
  }
  edit.onclick = () => toggleEditor(editor.hidden);
  editor.onsubmit = (event) => {
    event.preventDefault();
    toggleEditor(false);
    edit.focus();
  };
  editor.onreset = () =>
    requestAnimationFrame(() => {
      tryTitle();
      field.focus();
    });
  field.oninput = tryTitle;
  field.onkeydown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      toggleEditor(false);
      edit.focus();
    }
  };
  function updateOpenLink() {
    const url = new URL(
      original
        ? "original.html"
        : active === "n5"
          ? "n5.html"
          : byID.get(active).querySelector(".open").href,
      location.href
    );
    if (scene && !original) url.searchParams.set("scene", scene);
    get("#open").href = url.href;
  }
  function show(id, compare = false) {
    active = id;
    original = compare;
    chooser.value = id;
    get(".picker span").textContent = id.toUpperCase();
    const displayed = original ? "original" : id;
    const name = original ? "Original" : chooser.selectedOptions[0].textContent;
    const params = new URLSearchParams({ design: displayed, mode: root.dataset.tone, review: "1" });
    if (!dialog.open) scene = byID.get(id).dataset.scene || "cottage";
    if (scene) params.set("scene", scene);
    if (!dialog.open) {
      dialog.showModal();
      ready = false;
      frame.src = "study.html?" + params;
    } else if (ready) {
      frame.contentWindow.postMessage({ from: "covers", action: "choose", value: displayed }, "*");
    }
    if (location.hash !== "#" + id) {
      try {
        history.replaceState(null, "", "#" + id);
      } catch {}
    }
    get("#status").textContent = name;
    pressed(get("#compare"), original);
    get("#compare").textContent = original ? "Back to " + id.toUpperCase() : "Original";
    edit.disabled = original;
    if (original) toggleEditor(false);
    get("#keep").disabled = original;
    updateOpenLink();
    frame.title = name + " · Maksym Nebela";
    refresh();
  }
  function step(increment) {
    const visible = cards.filter((el) => !el.hidden);
    const list = visible.length && visible.includes(byID.get(active)) ? visible : cards;
    const i = list.indexOf(byID.get(active));
    show(list[(i + increment + list.length) % list.length].dataset.design);
  }
  function close() {
    dialog.close();
    toggleEditor(false);
    ready = false;
    frame.removeAttribute("src");
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {}
    if (byID.get(active)?.hidden) get('[data-filter="saved"]').focus({ preventScroll: true });
  }
  for (const card of cards) {
    const id = card.dataset.design;
    card.querySelector(".open").onclick = (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(id);
    };
    card.querySelector(".save").onclick = () => {
      toggle(id);
      if (card.hidden) get('[data-filter="saved"]').focus({ preventScroll: true });
    };
  }
  for (const button of all("button[data-filter]"))
    button.onclick = () => {
      filter = button.dataset.filter;
      refresh();
    };
  for (const button of all("button[data-size]"))
    button.onclick = () => setView(button.dataset.size, root.dataset.tone);
  get("#theme").onclick = () =>
    setView(root.dataset.size, root.dataset.tone === "light" ? "dark" : "light");
  get("#device").onclick = () =>
    setView(root.dataset.size === "mobile" ? "desktop" : "mobile", root.dataset.tone);
  get("#keep").onclick = () => toggle(active);
  get("#compare").onclick = () => show(active, !original);
  get("#previous").onclick = () => step(-1);
  get("#next").onclick = () => step(1);
  chooser.onchange = () => show(chooser.value);
  get("#close").onclick = close;
  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  document.addEventListener("keydown", (event) => {
    if (
      !dialog.open ||
      event.target === field ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    if (event.key === "[" || event.key === "]") {
      event.preventDefault();
      step(event.key === "[" ? -1 : 1);
    }
  });
  window.addEventListener("message", (event) => {
    if (!dialog.open || event.source !== frame.contentWindow || event.data?.from !== "in-frame")
      return;
    const { action, value } = event.data;
    switch (action) {
      case "ready":
        ready = true;
        if (field.value.trim()) tryTitle();
        if (value !== (original ? "original" : active)) show(active, original);
        break;
      case "theme":
        if (["light", "dark"].includes(value)) setView(root.dataset.size, value);
        break;
      case "scene":
        if (typeof value === "string" && /^[a-z]+$/.test(value)) {
          scene = value;
          updateOpenLink();
        }
        break;
      case "next":
        step(1);
        break;
      case "previous":
        step(-1);
        break;
      case "close":
        close();
        break;
    }
  });
  const linked = byID.get(location.hash.slice(1));
  if (linked && !linked.dataset.scene) filter = "all";
  setView("desktop", matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light");
  refresh();
  tryTitle();
  if (linked) show(linked.dataset.design);
})();
