function installProfile() {
  const about = $("#about"),
    bio = $("#bio"),
    lead = $(".lead", hero),
    toggle = $("#profileLink"),
    writing = $("footer > a", hero),
    contacts = $("#contacts"),
    actions = $$("[data-actor]", bio);

  function reflectActor() {
    for (const button of actions)
      button.setAttribute("aria-pressed", String(button.dataset.actor === deskHome.dataset.kind));
  }
  for (const button of actions) {
    button.onclick = () => $('.kinds button[data-kind="' + button.dataset.actor + '"]').click();
  }
  reflectActor();
  new MutationObserver(reflectActor).observe(deskHome, {
    attributes: true,
    attributeFilter: ["data-kind"],
  });
  function show(open, motion) {
    if (open === !about.hidden) return;
    const active = motion && !reduced.matches && !readContext().still;
    const shared = active
      ? $$(".mast .sign, .mast nav > *", hero).map((el) => [el, el.getBoundingClientRect()])
      : [];
    if (active) {
      const { fadeOut } = readContext();
      fadeOut(open ? lead : about);
      fadeOut($("footer", hero));
    }
    deskHome.classList.toggle("profile", open);
    deskHome.classList.toggle("closeup", open);
    about.hidden = contacts.hidden = !open;
    lead.hidden = writing.hidden = open;
    toggle.href = open ? "#writing" : "#about";
    toggle.textContent = open ? "writing" : "about";
    const sign = $(".sign", hero);
    sign.title = open ? "Back to writing" : "Next character";
    sign.setAttribute("aria-label", "Maksym Nebela · " + sign.title);
    if (!active) return;
    const fade = (el) => {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 220,
        easing: "ease-out",
        delay: 45,
        fill: "backwards",
      });
    };
    fade(open ? about : lead);
    fade($("footer", hero));
    for (const [el, from] of shared) {
      el.getAnimations().forEach((a) => a.cancel());
      const to = el.getBoundingClientRect();
      if (!from.width || !to.width) continue;
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      el.animate(
        [
          {
            transformOrigin: "0 0",
            transform:
              "translate(" + dx + "px," + dy + "px) scale(" + from.height / to.height + ")",
          },
          { transformOrigin: "0 0", transform: "none" },
        ],
        { duration: 340, easing: "cubic-bezier(.45,0,.2,1)" }
      );
    }
  }
  return { show };
}
