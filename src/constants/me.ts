export const ME = {
  name: "Maksym Nebela",
  position: "Software engineer at Veeam",
  location: "Prague, Czechia",
  email: "mailto:maxim.nebela@gmail.com",
  x: "https://x.com/maksymnebela",
  github: "https://github.com/ReaZzy",
  linkedIn: "https://www.linkedin.com/in/maksym-nebela/",
  cv: "/cv.pdf",
} as const;

export const absolute = (path: string) => new URL(path, import.meta.env.SITE).href;

export const person = {
  "@type": "Person",
  "@id": absolute("/#maksym"),
  name: ME.name,
  url: absolute("/about/"),
  jobTitle: "Software Engineer",
  sameAs: [ME.github, ME.linkedIn],
};
