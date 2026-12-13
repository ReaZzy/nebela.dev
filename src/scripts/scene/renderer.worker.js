import { develop } from "./develop.js";

let paint;
self.onmessage = ({ data }) => {
  if (data.layer) {
    const image = paint(data.layer, data.time, data.alpha).transferToImageBitmap();
    self.postMessage({ image }, [image]);
    return;
  }
  if (data.release) {
    paint = undefined;
    return;
  }
  developScene(data).catch((error) => self.postMessage({ error: String(error) }));
};

async function developScene(data) {
  if (!data.cached) {
    [data.pic, data.matte] = await Promise.all([
      createImageBitmap(data.pic),
      createImageBitmap(data.matte),
    ]);
  }
  const job = develop(data);
  let step = job.next();
  while (!step.done) step = job.next();
  const result = step.value;
  paint = result.paint;
  const { timing, size, screen } = result;
  const chimney = result.chimney?.transferToImageBitmap();
  const overlay = result.overlay?.transferToImageBitmap();
  const transfers = [];
  const layers = {};
  if (screen) {
    // The opening hides the weather. Send the ink first so its spring
    // can start while the worker prepares the still for Pause.
    const { width, height } = result.air;
    layers.prime = { width, height, time: data.time };
  } else {
    layers.still = result.air.transferToImageBitmap();
    transfers.push(layers.still);
  }
  if (!data.cached) {
    const { edge, feet, taps } = result;
    const print = result.print.transferToImageBitmap();
    const sky = result.sky.transferToImageBitmap();
    Object.assign(layers, { print, edge, feet, sky, taps });
    transfers.push(print, sky, edge.buffer, feet.buffer);
    data.pic.close();
    data.matte.close();
  }
  if (screen) transfers.push(screen.frame.data.buffer, screen.marks.buffer, screen.offsets.buffer);
  if (overlay) transfers.push(overlay);
  if (chimney) transfers.push(chimney);
  data.previous?.print.close();
  data.cached?.print?.close();
  self.postMessage({ ...layers, screen, overlay, timing, size, chimney }, transfers);
}
