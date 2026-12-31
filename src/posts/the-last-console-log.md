---
title: The last console.log("here")
published: "2026-12-31"
description: I still want to become an exceptional engineer, but I'm no longer sure what that means.
downloads: [epub, pdf]
---

I once had an 800-day LeetCode streak. Recently, I was tempted to hand a few dozen PRs over to the AI code reviewer I was supposed to be evaluating.

Throughout my relatively short career, I've always wanted to achieve greatness[^1] and be the colleague everyone would be excited to have. I knew it'd take a while, but I was pretty sure I knew how to get there. All I had to do was be consistent, read technical books, solve LeetCode problems, go to conferences, maybe buy a course every now and then.

And so I did. Some months felt like _Groundhog Day_, but I figured that was a good thing, because whenever I looked back, I could see I'd made progress. Every career goal seemed within reach if I just kept being consistent. At the end of the day, everyone knows "you can just do things".[^2]

Early in the AI era, I was convinced all that work had paid off even more than I'd expected. I thought the only people getting replaced were the “Senior [insert framework here] Developers” who didn't know much about computer science. The “true” hardcore devs ~~(those who use `nvim`)~~ weren't going anywhere.

Instead of spending hours debugging with `console.log`, I could just ask my beloved Sonnet to help me fix the bug and spend the time I saved designing the complex parts.

Little by little, I handed the complex parts over to AI, too.

My plan to stay ahead by understanding the under-the-hood things was starting to look a little shaky. Still, I was confident that learning to steer agents and verify their work would keep me safe in the long run.

At first, we had what seemed like very important team discussions about what belonged in `AGENTS.md` and what belonged in skills. We wrote very rigid instructions, only to find that we needed less and less of that prose over time.

The next logical step for me was to build an internal platform with code review and bugfixing. I was always hunting for more GitHub utilities for improving AI token efficiency with thousands of stars because of some viral X post.

So I am basically building an agentic system so I have some reason not to be replaced in the next cycle, and by doing so, replacing more and more of my work.

I already see that labs are making huge leaps in verification. They're even generating evals based on historical sessions. So it seems like I have to pivot once again?

## Yet another pivot

I think a lot of students and folks early in their careers can relate to that “unknown unknowns”[^3] feeling. It's fascinating to watch what feels like decades of technological change unfold right in front of you. It's also frightening to lose that sense of predictability. If you haven't made a name for yourself yet, choosing what to learn next feels like gambling on guessing the future career-shaper skill.

It's pretty easy to argue that we'll always need technical people. How's a non-programmer supposed to keep the architecture resilient and the code maintainable as a project grows? Piling agentic slop on top of agentic slop without engineering judgment will eventually blow up.

That's obviously the case for conventional software and libraries. But what if people no longer need maintainable software? What if everyone can solve their problem with a prompt, without the need to pay anyone except for Dario?

Programmers used to be the bottleneck. Now the barrier to entry is lower than ever, and the world is full of domain experts who can just prompt things into existence. Why do they need to burn their money on an idea-to-code converter?

That puts us programmers in an interesting position. Our area of expertise was helping other domain experts do things they could do without us in the future.

I see two options. We can build the libraries everyone else builds on top of, or we can take what we know into some entirely new field that's still somewhere in the fog of war.

But what actually sets someone who can maintain one of those underlying frameworks apart from someone who can't? Does the person maintaining it even have to be a programmer? Probably not. I think the answer to that first question is the missing part in resolving the dilemma of how to remain relevant.

## Getting better

On top of all that, I'm increasingly tempted to delegate the very work that forces me to think critically.

I used to learn a lot whenever an architectural decision I made shot us in the foot or a process I introduced had a low ROI. These days, I'm dealing with the consequences of code I never wrote and sometimes haven't even seen.

As the models get better, I find myself dealing with fewer and fewer outages. So I don't have to lose my mind and figure out what went wrong. And if I don't have to live with the consequences of my mistakes, how do I get better?

Of course, postmortems and error handling aren't the only ways to learn. But I keep noticing how little I have to do by hand these days and how much of the thinking I can delegate.

Back in January, I [wrote about AI-generated tests](https://nebela.dev/blog/fe-sdet-fe-here-is-why/#the-move).

> The scenarios still have to come from you.

Well, it was my turn.

Those PRs I mentioned earlier were for our platform's AI code review evals. I had to write the golden responses so we'd have something to measure the AI's reviews against.

As soon as I started labeling the PRs, I was enormously reluctant to spend enough time on each one to catch the less obvious issues and label errors. I could just stare blankly at the monitor and think about unleashing the AI beast to finish the work.

I'd been worrying about where I'd get to practice my judgment. Here were a few dozen chances, and I wanted out.

I spent days squeezing that labeling work into my day, and Anthropic released a new eval hillclimb to claude code by default almost immediately after.

These days, whenever I think about how to solve any problem, it feels like I'd rather just wait for the next model or a new @poteto skill. Thinking simply doesn't feel as exciting as it used to, and the times when I actually _have_ to think are getting rarer and rarer.

I used to believe the praise I received from my colleagues or the end result was the most important factor in my sense of inner satisfaction. Once I could have the finished feature almost instantly, the feeling of winning/earning was missing. I felt like little more than a meat proxy.

It turns out the part I found satisfying was brainstorming ways to solve a problem and battling with it until I get it right.

Clearly, I'm still struggling to find my place in this new era. Even though I'm doing pretty well now (I work on interesting projects and still get to use my brain from time to time), it's still hard to ignore how much the job itself has changed.

Being chronically online forces me to try out every new AI trend that ceases to exist or transforms within weeks after the hype. Regardless, it feels like we've exposed too many technical details to the end user (things like compaction and cache hits), and now the community is trying to find ways to hide them away.

For now, I'm going to romanticize the last `console.log` I wrote. Then I'll go back to ralph-looping, shifting left, persisting my agents, and hoping there's still room for human thought once we hit the singularity.

[^1]: [Whiplash](https://www.sonyclassics.com/film/whiplash).

[^2]: [Sam Altman on X](https://x.com/sama/status/1870527558783218106).

[^3]: [“Unknown unknown” on Urban Dictionary](https://www.urbandictionary.com/define.php?term=unknown+unknown).
