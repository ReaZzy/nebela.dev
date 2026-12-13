const nextSeries = $("#photoEnd .nextEnd");

function updatePhotoFooter() {
  const next = (roll + 1) % rolls.length;
  const collection = rolls[next];
  $("strong", nextSeries).textContent = collection.title;
  $(".stack", nextSeries).replaceChildren(
    ...collection.pics.slice(0, 3).reverse().map(photoThumbnail)
  );
  nextSeries.onclick = () => {
    series(next);
    $("#scroll").scrollTo({
      top: 0,
      behavior: reduced.matches || readContext().still ? "instant" : "smooth",
    });
    select.focus({ preventScroll: true });
  };
}

function photoThumbnail(pic) {
  const box = document.createElement("span");
  box.className = "photoThumb";
  const img = new Image();
  img.alt = "";
  img.loading = "lazy";
  img.decoding = "async";
  img.src = linkFor(pic.src, true);
  if (pic.crop) img.style.transform = pic.crop < 1 ? "scale(1.22)" : "scale(1.48)";
  box.append(img);
  return box;
}
