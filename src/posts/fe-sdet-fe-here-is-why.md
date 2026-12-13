---
title: I left frontend for SDET, then came back
published: "2026-01-16"
description: I used to wait for someone else to fix a broken build. A year in test automation changed that.
downloads: [epub, pdf]
# Keep links to the original headings alive when editing a title.
anchors:
  why-i-switched-to-testing: how-why-i-switched-to-sdet
  working-as-an-sdet: being-a-sdet
  why-test-results-get-ignored: fighting-for-visibility
  how-to-get-failures-fixed: how-to-achieve-higher-visibility
  keep-tests-simple: pragmatic-approach-to-tests
  keep-the-pipeline-running: sdet-should-be-resilient
  make-tests-easy-to-use: reduce-friction
  write-errors-people-can-act-on: have-meaningful-error-messages
  a-stack-trace-with-no-context: bad
  an-assertion-with-no-context: also-bad
  an-action-and-a-time-limit: good
  back-to-frontend: coming-back
  why-i-went-back: the-decision
  what-i-do-differently: the-move
  what-id-try-next: conclusion
---

Have you ever been afraid to SSH into a Linux machine to retrieve some logs, or, God forbid, restart a failed service?

I was. If the wrong version of Node broke a deploy, I’d wait for someone else to fix it.

My code worked locally. My tests passed. Whatever happened next wasn’t my problem, right?

Then I spent a year as a software development engineer in test (SDET).

![A handwritten arrow points from “should be your responsibility” to the failure between testing and deployment.](/writing/pipeline.png "620 of 623 tests passed. The wrong Node version blocked deployment.")

## Why I switched to testing

During my React premature-optimization era, a recruiter reached out to me with a role I was skeptical about. It was an emerging test automation team, so I'd be writing deployment configs, working with CI, and building E2E tests from scratch. After a few interviews, I realized my reluctance wasn't really about the role.

It was **fear**.

Fear of not being able to catch up with so many things that were new to me. Things I'd spent years avoiding would suddenly become my responsibility.

Then, there's that cliché interview question: "Why should we hire you?" I never had a good answer. I could talk about reusable components and cutting-edge tech, but so could everyone else.

The fact is, the SDET[^1] role scared me — that's exactly why I took it.

## Working as an SDET

The first thing you notice after becoming an SDET is that nobody really cares about you or your tests. Your work is either invisible or gets a quick "wow, great job," which is forgotten about the next day.

Compared to highly visible frontend work, that sucks.

![Visibility of work versus effort](/writing/visibility.svg "With a little effort, frontend work becomes visible quickly. Test engineering takes much more effort before people notice it. *Completely made up and subjective chart.*")

The difference is simple: a few hours spent on a new button or dialog produces something tangible you can immediately show. Testing doesn't work that way. You can spend months writing hundreds of tests, and unless you actively make them reliable and easy to use, nobody notices they exist at all.

### Why test results get ignored

When a build fails, how quickly does someone fix it?

Leave a few failures in the backlog and they start to pile up. Once everything is red, it’s easy to miss the one new failure that matters. At that point the tests are just burning CPU cycles.

When a team reaches the point where the test results are reviewed on every run, testing stops being noise and becomes a representation of a system's state.

### How to get failures fixed

1. **Report failures like a teammate**

   Our test runner files a bug with a screenshot and steps to reproduce it. It assigns the bug to the dev team lead.

   When a developer marks it as resolved, the runner checks again. If the test passes, it closes the bug. Otherwise, it reopens it with the latest details.

2. **Keep the bug count useful**

   When login fails, we skip the tests that depend on it. The team sees the failure it can fix, and the run finishes sooner.

   We also cap repeated errors. If the same dialog interrupts dozens of tests, the runner files at most eight reports.

3. **Improve one slow step**

   If debugging a failed deploy means looking through pages of logs, write a small parser and attach the relevant lines to the report.

### Keep tests simple

Once I started writing tests full-time, I had all the time in the world to make my scenarios as sophisticated as possible.

Did it help? No. I found that simpler tests bring higher ROI. They're easier to write, break less often, and build trust in the suite over time.

You might argue that simple tests miss edge cases. In practice, clever tests harm the reputation of the reliable tests and are eventually closed with "By Design."

### Keep the pipeline running

Do you know the main enemy of reliable tests? Flaky environments. An SDET has to ensure that the deployments are stable. If current deployment pipelines are consistently failing, your tests are slowly rotting.

Please make sure to write your own pipelines, or at least some wrappers, to guarantee a reliable schedule!

![A stick figure shields the tests and infrastructure from flaky deploys, broken UI selectors and random bugs.](/writing/testing.png "A reliable test suite needs someone to look after the infrastructure, too.")

### Make tests easy to use

I started treating the other developers as my customers. If they need to ask me what a test failure means, the report has work to do.

### Write errors people can act on

#### A stack trace with no context

```text
Error: Protocol error (Runtime.callFunctionOn): Target closed. at CDPSession.send (/node_modules/playwright-core/lib/server/cdpSession.js:72:19)
```

What failed? Why? Nobody is reading that, sorry.

#### An assertion with no context

```text
AssertionError: expected true to be false
```

Generic assertion with no context.

#### An action and a time limit

```text
Login failed: "Submit" button not found after 10s.
```

Clear context and action.

Your error messages should tell you what failed and, ideally, make it obvious.

## Back to frontend

### Why I went back

I'd been working as an SDET for more than a year. Even though it gave me life-changing lessons on how to approach my work, I still decided to switch back to frontend at the same company. The main reason is that the deeper you go, the more you build project-specific knowledge that doesn't transfer. The lessons got smaller.

Honestly, I just missed the frontend, and now I'm no longer afraid to do some nasty CI stuff.

### What I do differently

Remember when I said broken pipelines should be your responsibility? It became clear to me that the resilience part applies not only to SDETs but also to all devs.

The noticeable shift is that I no longer ignore failed CI. I check why something broke instead of waiting for someone else to notice. You won't always be able to fix it without proper DevOps knowledge, but it's worth learning — be the dev who actually cares!

Writing a lot of tests changed how I write code. I pay more attention to edge cases and structure things so they're easy to test. For example, when using React, I now extract as much logic into plain JS functions as possible — no hooks, no components, no worrying about shallow vs. full DOM rendering.

These days, good test titles might be all that's needed. AI can usually write good enough tests. But AI isn't yet great at knowing what to test. The scenarios still have to come from you.

## What I’d try next

Should every frontend dev do the same? Probably not.

But find the thing that scares you. The thing you've been hoping someone else will handle. That's your version of this. It has also finally given me a real answer to that stupid interview question.

Thank you for reading!

[^1]: I worked on test automation at Veeam from November 2024 to December 2025.
