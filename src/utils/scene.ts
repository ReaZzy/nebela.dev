import type { Scene } from "@/content/terrain";

// The static first paint and subsequent scene switches use the same responsive assets.
export function sceneStyle(scene: Scene) {
  const base = "/scenes/" + scene;
  return {
    "--wide": `url(${base}-wide.webp)`,
    "--night": `url(${base}-wide-dark.webp)`,
    "--phone": `url(${base}-phone.webp)`,
    "--dim-phone": `url(${base}-phone-dark.webp)`,
  };
}
