import type { Scene } from "./terrain";

interface Place {
  id: Exclude<Scene, "desk">;
  name: string;
  alt: string;
  source?: string;
  width: number;
  height: number;
}

export const places: Place[] = [
  {
    id: "cottage",
    name: "Ireland",
    alt: "A stone cottage in long grass under a quiet grey sky",
    source: "04_10",
    width: 912,
    height: 608,
  },
  {
    id: "saxer",
    name: "Switzerland",
    alt: "A row of limestone towers above green Swiss pastures",
    width: 912,
    height: 608,
  },
  {
    id: "steam",
    name: "Rotorua",
    alt: "Steam drifting across dark rocks below a forested ridge",
    source: "01_01",
    width: 912,
    height: 608,
  },
  {
    id: "evening",
    name: "Alpine dusk",
    alt: "Pale ranges receding into a golden sunset between dark slopes",
    source: "05_00",
    width: 912,
    height: 608,
  },
  {
    id: "water",
    name: "Black swans",
    alt: "Two black swans and a gull on a windblown lake",
    source: "00_09",
    width: 912,
    height: 608,
  },
  {
    id: "cliff",
    name: "Irish coast",
    alt: "A boat passing a steep cliff in rough grey water",
    source: "04_05",
    width: 912,
    height: 608,
  },
  {
    id: "sunlight",
    name: "Irish hills",
    alt: "Low sun, a hillside path and the dark roofs of a valley",
    source: "04_00",
    width: 912,
    height: 608,
  },
  {
    id: "glacier",
    name: "Glacier",
    alt: "A mountain framed by a deep cleft between walls of blue ice",
    width: 912,
    height: 610,
  },
];
