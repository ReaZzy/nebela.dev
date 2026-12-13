// Clipboard access can be blocked in local documents and embedded readers.
// Keep the selectable source available without scripts or clipboard permission.
async function copyMarkdown(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Local files and embedded readers may lack the async Clipboard API.
    let written = false;
    function write(event) {
      if (!event.clipboardData) return;
      event.clipboardData.setData("text/plain", text);
      event.preventDefault();
      written = true;
    }
    document.addEventListener("copy", write);
    try {
      return document.execCommand("copy") && written;
    } catch {
      return false;
    } finally {
      document.removeEventListener("copy", write);
    }
  }
}

for (const button of document.querySelectorAll(".copy-md")) {
  const manual = button.nextElementSibling;
  const source = manual.querySelector("textarea");
  const label = button.textContent;
  button.hidden = false;
  manual.hidden = true;
  manual.querySelector("summary").textContent = "Markdown source";
  let reset;
  function show(text) {
    if (button.textContent === text) return;
    button.textContent = text;
    if (
      button.closest("[data-still]") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !button.getClientRects().length
    )
      return;
    button.animate([{ opacity: 0.58 }, { opacity: 1 }], { duration: 120, easing: "ease-out" });
  }
  button.addEventListener("click", async () => {
    const copied = await copyMarkdown(source.value);
    clearTimeout(reset);
    show(copied ? "Copied" : "Copy manually");
    manual.hidden = copied;
    manual.open = !copied;
    if (!copied && button.getClientRects().length) {
      source.focus();
      source.select();
    }
    button.toggleAttribute("data-copied", copied);
    reset = setTimeout(() => {
      show(label);
      button.removeAttribute("data-copied");
    }, 1500);
  });
}
