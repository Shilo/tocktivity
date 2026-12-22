# Guide to the documents

To use the app, read the [user guide](user-guide.md). To run, build and test it, read the
[development guide](development.md). Coding agents start from [`../AGENTS.md`](../AGENTS.md).

| Document | What it answers |
|---|---|
| [`user-guide.md`](user-guide.md) | How to use the app: timers, clients, History, invoices, backup, installing. |
| [`development.md`](development.md) | Setup, demonstration data, every command and script, the repo layout, deploying. |
| [`architecture/overview.md`](architecture/overview.md) | **How the app is put together**, in one page. |
| [`features.md`](features.md) | Everything the app does. |
| [`../src/locales/TRANSLATING.md`](../src/locales/TRANSLATING.md) | How to translate the interface: tone, fixed terms, notes on single texts. |
| [`limitations.md`](limitations.md) | What it does not do, and the risks you should know. |
| [`brand.md`](brand.md) | Logos, app and web icons, social artwork and usage guidelines. |
| [`../AGENTS.md`](../AGENTS.md), [`agent-instructions.md`](agent-instructions.md) | The rules coding agents follow here, and how to edit them. `CLAUDE.md` only points to `AGENTS.md`. |
| [`media/`](media) | The images the README shows. |

## The record

How the project got here. Read in this order if you are new to it.

| Document | What it answers |
|---|---|
| [`requirements.md`](requirements.md) | What was asked for, restated as numbered requirements. |
| [`../PRODUCT.md`](../PRODUCT.md) | Who it is for, the tone, and what it must never become. |
| [`research/01-market-landscape.md`](research/01-market-landscape.md) | About 55 existing trackers: what they do with parallel timers and invoices, and the gap. |
| [`research/02-open-source-implementations.md`](research/02-open-source-implementations.md) | How open-source trackers model timers and invoices, with licences. |
| [`research/03-ux-and-invoice-design.md`](research/03-ux-and-invoice-design.md) | Interface and invoice patterns worth keeping or avoiding. |
| [`decisions.md`](decisions.md) | **The decision log.** Every material choice, who argued what, and what was rejected. The second round (D20–D23) and the timers-alone frame (D24) are at the end. |
| [`architecture/`](architecture) | The overview above, plus two independent proposals, two cross-reviews of the draft decisions, the data-layer specification, and the measured PDF spike. |
| [`design/concepts/`](design/concepts) | Three different interface concepts as working HTML, with screenshots. |
| [`design/critique/`](design/critique) | Three independent critiques of the concepts. |
| [`design/design-decisions.md`](design/design-decisions.md) | Which concept won, what was taken from the others, and the ten rules of the interface. |
| [`design/branding/README.md`](design/branding/README.md) | Historical logo concepts and asset proposals. |
| [`../DESIGN.md`](../DESIGN.md) | The design system as built: colour, type, spacing, components. |
| [`design/final/shots/`](design/final/shots) | Screenshots of the first version, taken from the running product. |
| [`design/app-feel/shots/`](design/app-feel/shots) | Screenshots from the D24 redesign, before the Cuckoo identity. See [current product images](media/) for the new branding. |
| [`research/app-feel-klocked-pomofocus.md`](research/app-feel-klocked-pomofocus.md), [`research/app-feel-survey.md`](research/app-feel-survey.md) | Second round: what makes small timer apps feel like applications, from Klocked, Pomofocus and a wider survey. |
| [`design/app-feel/`](design/app-feel) | Second round: four brainstorm reports (the frame, Settings, de-forming the screens, and an integrator's critique with a dark-theme audit). The frame they led to (D20) was rejected by the owner. |
| [`design/app-feel/v2-proposal.md`](design/app-feel/v2-proposal.md), [`v2-challenge.md`](design/app-feel/v2-challenge.md) | The timers-alone frame (D24): a designer's proposal and an engineer's attack on the lead's plan, written before it was built. |
| [`reviews/`](reviews) | Independent reviews of the data layer, the interface code and the finished design, each with the response. |
| [`test-results.md`](test-results.md) | What was tested, how, and the results, including measured performance. |
| [`git-history.md`](git-history.md) | The commits in order, with what each one added. |

## Who did what

The lead agent (Claude Fable 5.2) acted as project manager and design engineer: wrote the requirements, the decision
log, the three concepts, the design system, the app shell, Timers, History and the invoicing screens, and verified
every delegated result before accepting it. Sub-agents ran on the two models the brief named, both of which were
available: **Claude Opus 5.5 at high effort** (market research, an architecture proposal, a cross-review, design
critiques, the data layer, the PDF spike and port, the Clients and Settings screens) and **GPT 6.2
Sol at medium effort** through the Codex CLI (an architecture proposal, a cross-review, a design critique, and the
adversarial reviews of the data layer, the interface code and the final changes). The finished design was reviewed by a separate
design-review sub-agent. No author was the only reviewer of their own work.

**Second round (app feel).** The owner asked for the brainstorming to be done by several Claude Fable 5.2 and
Claude Opus 5.5 agents at high effort, and both were used. Fable: the wider survey, the frame brainstorm, the
de-forming brainstorm, and the rework of History and of Invoices. Opus: the Klocked and Pomofocus research, the
Settings brainstorm, the integrator's critique, the rework of Clients, and the independent code reviews. The lead
(Fable) built the frame, Settings, the timer board and the dark theme pass, wrote the decisions, and checked each
result in the running app before accepting it.
