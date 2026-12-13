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
    button.onclick = () => readContext().selectRole(button.dataset.actor);
  }
  reflectActor();
  new MutationObserver(reflectActor).observe(deskHome, {
    attributes: true,
    attributeFilter: ["data-kind"],
  });
  function show(open) {
    if (open === !about.hidden) return;
    deskHome.classList.toggle("profile", open);
    deskHome.classList.toggle("closeup", open);
    about.hidden = contacts.hidden = !open;
    lead.hidden = writing.hidden = open;
    routeLink(toggle, open ? "writing" : "about");
    toggle.textContent = open ? "writing" : "about";
    const sign = $(".sign", hero);
    sign.title = open ? "Back to writing" : "Next character";
    sign.setAttribute("aria-label", "Maksym Nebela · " + sign.title);
  }
  return { show };
}
