/// <reference lib="webworker" />
import type { Job, Reply, WorkerRequest } from "./types.ts";
import { develop } from "./develop.ts";

type WorkerResult = ReturnType<typeof develop> extends Generator<unknown, infer R> ? R : never;
const worker = self as unknown as DedicatedWorkerGlobalScope;
let paint: WorkerResult["paint"] | undefined;
worker.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  if ("layer" in data) {
    const image = (
      paint!(data.layer, data.time, data.alpha) as OffscreenCanvas
    ).transferToImageBitmap();
    worker.postMessage({ image }, [image]);
    return;
  }
  if ("release" in data) {
    paint = undefined;
    return;
  }
  developScene(data).catch((error) => worker.postMessage({ error: String(error) }));
};

async function developScene(data: Job) {
  const images = data.cached
    ? undefined
    : await Promise.all([createImageBitmap(data.pic), createImageBitmap(data.matte)]);
  const job = develop(data.cached ? data : { ...data, pic: images![0], matte: images![1] });
  let step = job.next();
  while (!step.done) step = job.next();
  const result = step.value;
  paint = result.paint;
  const { timing, size, screen } = result;
  const chimney = (result.chimney as OffscreenCanvas | undefined)?.transferToImageBitmap();
  const overlay = (result.overlay as OffscreenCanvas | undefined)?.transferToImageBitmap();
  const transfers: Transferable[] = [];
  const layers: Partial<Reply> = {};
  if (screen) {
    // The opening hides the weather. Send the ink first so its spring
    // can start while the worker prepares the still for Pause.
    const { width, height } = result.air;
    layers.prime = { width, height, time: data.time };
  } else {
    layers.still = (result.air as OffscreenCanvas).transferToImageBitmap();
    transfers.push(layers.still);
  }
  if (!data.cached) {
    const { edge, feet, taps } = result;
    const print = (result.print as OffscreenCanvas).transferToImageBitmap();
    const sky = (result.sky as OffscreenCanvas).transferToImageBitmap();
    Object.assign(layers, { print, edge, feet, sky, taps });
    transfers.push(print, sky, edge!.buffer, feet!.buffer);
    images?.forEach((image) => image.close());
  }
  if (screen) transfers.push(screen.frame.data.buffer, screen.marks.buffer, screen.offsets.buffer);
  if (timing) transfers.push(timing.target.buffer, timing.sheetDelay.buffer);
  if (overlay) transfers.push(overlay);
  if (chimney) transfers.push(chimney);
  (data.previous?.print as ImageBitmap | undefined)?.close();
  (data.cached?.print as ImageBitmap | undefined)?.close();
  worker.postMessage({ ...layers, screen, overlay, timing, size, chimney }, transfers);
}
