import type { places } from "../../content/terrain";
import type { framingFor } from "./crop.ts";
import type { composition } from "./frame.ts";
import type { dissolve } from "./exchange.ts";

export type Place = (typeof places)[number];
export type Crop = ReturnType<typeof framingFor>;
export type Frame = ReturnType<typeof composition>;
export type Brush = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Photo = HTMLImageElement | ImageBitmap;
export type Sources = () => Promise<[Blob, Blob]>;
export interface Size {
  width: number;
  height: number;
}
export interface Highlights {
  taps?: Uint32Array;
}
export interface ScreenData {
  frame: ImageData;
  marks: Uint32Array;
  offsets: Uint32Array;
}
export interface Layers<T> extends Highlights {
  print: T;
  sky: T;
  size: Size;
  edge: Float32Array;
  feet: Float32Array;
}
export interface Previous {
  H: number;
  print: CanvasImageSource;
  edge: Float32Array;
  origin?: number;
}
export interface RequestData {
  cfg: Place;
  W: number;
  altitude: number;
  dpr: number;
  field: { left: number; right: number };
  crop: Crop;
  dark: boolean;
  fxHeight: number;
  first: boolean;
  opening: boolean;
  morph: boolean;
  dir: number;
  time: number;
  density: number;
  chimney: boolean;
  previous: Previous | null;
}
interface Cached extends Highlights {
  print?: CanvasImageSource;
  edge?: Float32Array;
}
type Input<T> = RequestData &
  (
    | { pic: T; matte: T; cacheKey?: string; cached?: never }
    | { pic: Size; matte?: never; cacheKey?: never; cached: Cached }
  );
export type Job = Input<Blob>;
export type Decoded = Input<Photo>;
export type WorkerRequest =
  Job | { release: true } | { layer: "air" | "overlay"; time: number; alpha: number };
export type WorkerResponse = Reply | { image: ImageBitmap } | { error: string };
export interface Rendered<T> extends Partial<Layers<T>> {
  size: Size;
  screen: ScreenData | null;
  overlay?: T;
  timing?: ReturnType<typeof dissolve>["timing"];
  chimney?: CanvasImageSource;
}
export interface Reply extends Rendered<ImageBitmap> {
  still?: ImageBitmap;
  prime?: Size & { time: number };
}
export interface Live extends Rendered<HTMLCanvasElement> {
  air: HTMLCanvasElement;
  paint: (layer: "air" | "overlay", time: number, alpha?: number, paused?: boolean) => void;
  dispose?: () => void;
}
export type Finished = Live & Layers<HTMLCanvasElement>;
