export const experience = [
  {
    name: "Veeam",
    company: "Veeam Software",
    href: "https://www.veeam.com/",
    location: "Prague, Czechia",
    roles: [
      {
        title: "Software Engineer — Frontend & AI Platforms",
        start: "2026-03",
        summary:
          "I proposed and now co-lead an AI platform for 30 engineers across 20+ frontend and backend projects. We use it to plan features, review code, localize software, and fix bugs.",
        highlights: [
          "Proposed and co-led development of an AI platform used by 30 engineers on 20+ frontend and backend projects to plan features, review code, localize software and fix bugs",
          "Automated bug triage, repair and verification in labs or with a custom stateful OpenAPI mock server, producing 48 patches in 1 month, 28 of which engineers accepted unchanged after reviewing before-and-after videos",
          "Built an AI code reviewer used on nearly 100 unique PRs daily (65–70% fix rate on flagged issues), securing adoption on 2 backend projects by catching conflicts between code changes and linked requirements",
          "Built a TypeScript runtime that provisions labs and authenticates Playwright sessions before running sandboxed agents across repositories in parallel, with WebMCP access, retry limits and checkpoint recovery",
          "Created an agent evaluation suite that exposed excessive tool use, then capped tool calls, lowered reasoning effort and replaced the code graph with direct repository search, cutting cost per code review by 35%",
          "Owned features for item-level restores in Veeam Explorers, replication, resource tagging and storage integration",
        ],
      },
      {
        title: "Software Engineer — Test Platforms & Infrastructure",
        start: "2024-11",
        end: "2026-02",
        summary:
          "I built a test runner that cut runtime by 60% and a platform for deploying labs and investigating failures. Today, our AI agents use those same labs to reproduce bugs and verify fixes.",
        highlights: [
          "Co-developed an internal test framework on top of Playwright and built its runner, which used a dependency graph to schedule tests and cloud provisioning in parallel, cutting runtime by 60%",
          "Cut UI validation for AWS and Azure from days to under an hour with 300+ tests run nightly against each build",
          "Built a testing platform in React, C# and PostgreSQL where engineers could provision labs on demand and trace blocked tests to the first failed prerequisite in an interactive graph with run history, logs and videos",
          "Built an Azure DevOps integration that routed failed tests to team leads, limited duplicate reports and used reruns to close verified fixes or reopen the original bug with updated evidence",
          "Automated a recovery workflow too complex for routine manual QA, building isolated networks with 60+ Azure resources and comparing VM, disk and database configurations and checksums before backup and after restore",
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
          "I established architecture reviews for the Pangea CMS team and migrated pages and dialogs from ASPX to React. The CMS serves 100+ news sites in 50+ languages.",
        highlights: [
          "Established an architecture review practice for the CMS team to assess design trade-offs before implementation",
          "Migrated 10+ ASPX pages and dialogs to React and Material UI in a CMS serving 100+ news sites in 50+ languages",
          "Eliminated 36% of duplicate code in Pangea CMS, removing about 5,000 lines identified with jscpd",
          "Implemented GraphQL code generation to catch mismatches between CMS queries and the API schema",
          "Centralized role-based access checks with Apollo and React Context to prevent recurring permission errors",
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
          "I built the booking flow and real-time chat for ",
          { label: "Campiri", url: "https://www.campiri.com/" },
          ", an RV rental marketplace.",
        ],
        highlights: [
          "Cut landing page development time by 50% and raised PageSpeed Insights scores by 20% with a reusable React component library built alongside 2 designers",
          "Introduced 30+ Playwright end-to-end tests in CI to automate smoke testing before Campiri releases",
          "Built the full booking flow, real-time chat and a multilingual blog with custom widgets for an RV rental platform",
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
        summary:
          "I led three junior developers at a web studio and automated site builds using GitLab CI, Node.js, and Airtable.",
        highlights: [
          "Led 3 junior developers and handled client communication, helping the studio win 2 new projects",
          "Increased unit test coverage by 40% with Jest and Enzyme tests for edge cases in financial logic",
          "Automated static site builds with GitLab CI, webhooks and Node.js scripts that pulled content from Airtable",
        ],
      },
    ],
  },
];
