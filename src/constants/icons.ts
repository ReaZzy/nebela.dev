export const paths = {
  // The moving tip overlaps the fixed shaft so the stroke stays constant as it extends.
  forward: ["M3 12H20", "M15 12H20M13 5l7 7-7 7"],
  back: ["M21 12H4", "M9 12H4M11 5l-7 7 7 7"],
  chev: ["M6 9l6 6 6-6"],
  external: ["M5 19 18 6", "M13 11 18 6M6 6h12v12"],
  copy: ["M9 9h11v12H9zM15 6V3H4v12h2"],
  download: ["M12 3v13m-5-5 5 5 5-5", "M4 20h16"],
  rss: ["M4 5c8.3 0 15 6.7 15 15M4 11a9 9 0 0 1 9 9M6 19a1 1 0 1 1-2 0 1 1 0 0 1 2 0"],
  moon: ["M20.5 14.8A9 9 0 0 1 9.2 3.5a9 9 0 1 0 11.3 11.3Z"],
  sun: [
    "M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0ZM12 1v2.3M12 20.7V23M1 12h2.3M20.7 12H23M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M4.2 19.8l1.6-1.6M18.2 5.8l1.6-1.6",
  ],
  close: ["M6 6 18 18 M6 18 18 6"],
  pause: ["M8 5v14M16 5v14"],
  play: ["M7 4l12 8-12 8V4Z"],
};
