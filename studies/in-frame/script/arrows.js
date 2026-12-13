// Keep the handwritten gesture on the article link.
const articleLink = $(".lead .headline", root),
  pen = $(".penArrow", articleLink);
function inkGesture(mark) {
  if (!motionOK() || root.hasAttribute("data-tracing")) return;
  const line = $(".quill", mark),
    tip = $(".nib", mark);
  for (const el of [line, tip]) el.getAnimations().forEach((a) => a.cancel());
  artistMotion(
    line,
    [
      { strokeDasharray: "1", strokeDashoffset: 0 },
      { strokeDasharray: "1", strokeDashoffset: 0.65, offset: 0.26 },
      { strokeDasharray: "1", strokeDashoffset: 0 },
    ],
    268,
    { easing: "cubic-bezier(.27,.02,.2,1)" }
  );
  artistMotion(
    tip,
    [
      { transform: "translateX(0) scale(1)" },
      { transform: "translateX(-22px) scale(.74)", offset: 0.25 },
      { transform: "translateX(3px) scale(1.05)", offset: 0.74 },
      { transform: "translateX(0) scale(1)" },
    ],
    268,
    { easing: "cubic-bezier(.27,.02,.2,1)" }
  );
}
watch(articleLink, () => {
  if (!readingNow()) inkGesture(pen);
});
