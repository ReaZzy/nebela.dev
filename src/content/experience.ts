export const experience = [
  {
    name: "Veeam",
    company: "Veeam Software",
    href: "https://www.veeam.com/",
    location: "Prague, Czechia",
    roles: [
      {
        title: "Software Engineer, Frontend",
        start: "2026-01",
        summary:
          "Building enterprise backup and recovery interfaces. Co-leading an internal AI platform for code review and automated bug fixing.",
        highlights: [
          "Build interfaces for enterprise backup and recovery.",
          "Co-lead an internal AI platform for code review and automated bug fixing.",
        ],
      },
      {
        title: "Software Engineer, SDET",
        start: "2024-11",
        end: "2025-12",
        summary:
          "Built testing infrastructure from scratch, including a custom Playwright runner, cloud provisioning and CI/CD pipelines.",
        highlights: [
          "Cut test runtime by 60% with a Playwright runner that provisions infrastructure and runs tests in parallel.",
          "Automated 300+ AWS and Azure workflows. A CI run replaced days of manual checks with under an hour of validation.",
          "Built a shared portal for deployments, test results, logs and bug reports using C#, React and Postgres.",
        ],
      },
    ],
  },
  {
    name: "Radio Free Europe",
    company: "Radio Free Europe/Radio Liberty",
    href: "https://www.rferl.org/",
    location: "Prague, Czechia",
    roles: [
      {
        title: "Frontend Developer",
        start: "2023-04",
        end: "2024-10",
        summary:
          "Developed a configurable in-house CMS for journalists and maintained news websites serving millions of readers.",
        highlights: [
          "Migrated over 10 legacy ASPX pages and complex dialogs to React, updating the visual design and improving developer efficiency with Material UI.",
          "Identified and eliminated 36% (approximately 5,000 lines of code) of code duplication within the CMS using jscpd, addressing potential maintainability issues.",
          "Promoted a culture of continuous improvement by successfully advocating for an architecture design review process, aiming to strengthen developer skills and code quality.",
          "Implemented GraphQL code generation with graphql-codegen, enhancing code reliability and type safety, and preventing bugs caused by API schema changes.",
          "Created an RBAC permission guard using Apollo and React Context API, eliminating repetitive permission checks, improving page stability, and preventing recurring access-related bugs.",
        ],
      },
    ],
  },
  {
    name: "Prague Labs",
    company: "Prague Labs",
    location: "Prague, Czechia",
    roles: [
      {
        title: "Frontend Developer",
        start: "2022-06",
        end: "2023-03",
        summary: [
          "Built booking and real-time messaging for ",
          { label: "Campiri", url: "https://www.campiri.com/" },
          ", an RV rental marketplace.",
        ],
        highlights: [
          "Collaborated with a team of 2 designers to build a React component library, reducing landing page development time by 50% (from 1 day to 4 hours) and boosting PageSpeed Insights score by 20%.",
          "Introduced over 30 Playwright E2E tests covering crucial Campiri project functionality and putting them into CI for smoke testing of frequent releases.",
          "Implemented a custom JavaScript embeds widget for the WYSIWYG editor using RegExp for input validation to prevent blog users from XSS and malicious iframes.",
          "Delivered critical product functionality such as real-time chat, booking calendars, and a multilingual blog with secure custom widgets, enabling key host–guest interactions and driving user engagement.",
        ],
      },
    ],
  },
  {
    name: "Dalyoko",
    company: "Dalyoko",
    location: "Remote (Ukraine)",
    roles: [
      {
        title: "Frontend Developer",
        start: "2021-12",
        end: "2022-06",
        summary: "Led a team of three junior developers at a small web studio.",
        highlights: [
          "Led a team of 3 junior developers, which contributed to securing 2 new projects.",
          "Increased unit test coverage by 40% using Jest and Enzyme to ensure the validity of edge cases in vulnerable finance parts and enable the possibility of safe refactoring.",
          "Set up GitLab CI/CD pipelines with webhook triggers and Node.js scripts to fetch content from Airtable for automated static site builds.",
        ],
      },
    ],
  },
];
