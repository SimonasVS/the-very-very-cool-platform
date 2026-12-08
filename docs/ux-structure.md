# Fit check: screen structure and flow

This is the structure only: screens, what is on them, in what order, and every state. Visual style, motion and components come later from your style examples. Each element names the API field it shows, so the UI can be built straight on the backend.

## Principles

1. **One question at a time.** Each screen has one job and one main action.
2. **Answers before analysis.** The report opens with what to do, then why, then the evidence. Never the other way round.
3. **Complexity on request.** Every layer below the first is one tap away and never in the way.
4. **Honest about limits.** Missing input is never hidden: locked or limited parts are shown with the exact thing that unlocks them.
5. **Theory is visible but not in the way.** Plain-language labels on top (from `GET /api/meta`), theory names in the third layer.

## Flow

```
Start ──> Check and fill ──> Run (live) ──> Verdict (draft) ──> Local checks ──> Final plan
  │             ▲                                                     │
  └─ Demo ──────┼──────────────> Run (replay) ──> ... same as above ──┘
                └── "Add X to unlock Y" links from anywhere
```

Five screens, plus the demo entry and a list of past runs. A first-time user reaches a verdict in about five minutes of their own time.

---

## 1. Start

**Job:** get the pitch in one go.

- Headline: "What are you launching, and where?"
- One large text box (`pitch`, max 8,000 characters). Placeholder example, not lorem ipsum: "We sell bottled cold brew tea in Lithuania and want to launch in Japan..."
- File drop, optional: "Add your numbers: price list, P&L, pitch deck (PDF, CSV, images)". Max 5 files, 20 MB in total (`meta.limits`).
- Main action: **Read my plan** -> `POST /api/intake`.
- Secondary link: **See how it works: a coffee chain enters Australia in 2000** -> Demo (section 7).
- Small link: **Your past checks** (runs saved in this browser, each opening its report).

States:
- Reading: show the pitch being parsed into fields as they arrive (the profile fills in on the next screen).
- Error 400 (too short, too long, too many files): inline under the field, in the API's words.
- Error 503 (AI not configured or over the spend cap): "Live analysis is unavailable right now. Try the demo." with the demo link.
- Skipped files (`skippedFiles`): listed under the drop zone with the reason, not as an error.

## 2. Check and fill

**Job:** confirm what the AI read, and fill only what matters.

Layout: two columns on desktop, stacked on mobile.

**Top of the left column: what is still needed.** The first thing the user sees is a short list, never the whole form:
1. Required fields that are empty, or that hold an AI guess not yet confirmed. A guess for a required field does not count until the user confirms it (the gate says "(confirm our guess)").
2. The follow-up questions (`followUps`, up to 3), each as a quick card with the right input type and a one-line "why" ("unlocks break-even at local prices").

**Below: the profile, in six short cards, collapsed when complete.**
1. Company and product (`company.name`, `company.homeCountry`, `company.industry`, `company.yearsOperating`, `product.*`)
2. Where (`targetMarkets`, max 3, with optional cities)
3. Numbers (`pricing.*`, `scale.*`, `financials.*`)
4. How you plan to enter (`entry.mode` single choice, `entry.mustStaySame` multi choice; labels from `meta.options`)
5. Your decision (`decision.maxAffordableLoss`, `decision.decideBy`, `decision.successLooksLike`, `decision.knownCompetitors`). These size "commit now" and the kill lines to the founder's real situation.
6. Customers and operations (`customers.*`, `operations.*`, `whyItWillWork`)

`analysisAsOfYear` is not shown in the normal flow; only the demo sets it.

Every pre-filled value carries a small source tag from `provenance`: "you said", "from your file", or "our guess, please check".

Input types:
| Field | Input |
|---|---|
| Text fields | Single line, or short text area for descriptions |
| Money (`homePrice`, `plannedLocalPrice`, `unitCost`, `launchBudget`, `maxAffordableLoss`) | Amount + currency + "per what" |
| `grossMarginPct` | Number with %, offered as "or give your margin instead" under unit cost |
| `entry.mode`, `product.form` | Single choice chips |
| `entry.mustStaySame` | Multi choice chips |
| `targetMarkets` | Country picker, up to 3, cities optional |

Where a "missing" link jumps to:
| Gate key | Scrolls to |
|---|---|
| `pricing.homePrice` | Numbers card, home price (with "or your planned local price" next to it) |
| `scale` | Numbers card, planned locations (with units and budget as alternatives) |
| `targetMarkets` | Where card |
| any other key | The field with that path |

**Right: the analysis checklist** (from `POST /api/gate` with the profile and provenance, re-run on every change, no AI cost).
- Six rows, one per module (`gate.modules`), in plain names from `meta.modules`.
- Each row is full, limited or locked, shown with a word as well as an icon:
  - Full.
  - Limited: with the first "Add X to Y" line from `limitations`. Tap jumps to `missingFields[0]`.
  - Locked: with what is missing.
- A count on top: "4 of 6 full, 2 limited".

Main action: **Run the fit check**.
- Disabled while `gate.canRun` is false. The helper text names what is missing (`missingHardMinimum`), each as a link to its field (`missingHardMinimumFields`).
- When it runs with limited modules, a one-line confirmation: "2 parts will be limited. You can run it now, or add your unit cost first."
- A 422 from `POST /api/runs` (code `insufficient_input`) returns the user here with the missing fields highlighted.

## 3. Run (live)

**Job:** make the wait feel like watching an expert work, and give a reason to trust the result.

Opened with `POST /api/runs` (Server-Sent Events). Takes about 2 to 4 minutes per market.

Structure, top to bottom:
1. **Progress line**: `progress.percent`, plus the current `stage.message` ("Researching Australia"), and a small running cost (`cost.usd`).
   - **Leave and come back**: the run's link (`/runs/:runId`, known from `run_started`) is shown at once. Closing the tab does not stop the run.
2. **Evidence wall**: each `finding` event appears as a card: the claim, its topic, and the source domain (`source.domain`). Cards arrive at a readable pace (queue them, at most about one per second), and a finding with no source is tagged as such. This is the moment that shows the depth of the research.
3. **Six lens cards** in a grid, one per planned module (`run_started.modulesPlanned`):
   - Pending (after `module_start`: "Looking at habit fit").
   - Done (`module`): headline + risk level + the top assumption at risk.
   - Limited: same, with a "limited" tag.
   - Locked (`blocked`): greyed, shows what was missing.
   - Failed (`module_failed`): "This part could not finish" with the reason.
4. **Verdict reveal** (`verdict`, `final: false`): the verdict word and one-liner, then the button **See the plan**.

With several markets, each market is a tab; tabs show their own progress.

Errors:
- `error` with `code: budget_exceeded`: "This run reached its spend limit. Here is what finished." and show the partial report.
- `market_failed`: that market's tab shows the reason, with a retry button only when `retryable` is true; other markets carry on.
- Any other `error`: the message, and retry when `retryable`.
- Connection lost: keep what arrived and fetch the saved report from `GET /api/runs/:id` once it is done (`run_started.runId` is known from the first event).

## 4. Verdict and plan (the report)

**Job:** tell the user what to do next, and let them dig as deep as they want.

With 2 or 3 markets, the report opens on a **comparison table** first: one row per market with verdict, confidence, top risk, commit now and total test cost. Choosing a row opens that market's report; a sticky market switcher stays on top. Markets that failed (`failedMarkets`) appear as rows with their reason.

### Layer 1: the answer (always visible)
- **Verdict** (`draftVerdict.verdict` with `meta.verdicts` label), **one-liner**, **confidence**.
- **Commit now / next gate**: `maxCommitmentNow` and `nextGate`, as two short lines. This is the "don't open at full scale" moment.
- **This week** (`mondayPlan`): 3 to 5 actions, each with an owner role, a due day and what to spend. This is what the founder does on Monday.
- **The riskiest assumptions, each paired with its cheap test** (`riskyAssumptions`, in order; usually 3, design for 0 to 3). One card per pair, collapsed to test name, cost and kill line:
  - The assumption, in the user's terms, with severity and "unproven" or "evidence says no" (`evidenceState`).
  - One Rogers line, from `rogersAttribute` and the matching `rogers` score: "Compatibility 2 of 5: ..." This keeps the theory in the first layer.
  - The test: name, type label (`meta.prototypeTypes`, e.g. "Experience test"), duration, cost range, success metric, kill line.
  - Expand for: what decision it informs, sample and location, local benchmark, how to read young customers' posts (`genZSignal`).
- For **kill**: the kill reasons and scope ("this plan" or "this market") replace the test cards' heading.
- For **adapt**: the adaptations list, each tagged with its change type (`meta.innovationTypes`).
- Banner while the verdict is a draft: "Draft verdict. Answer 3 local questions to finalise it." -> screen 5.

### Layer 2: why (one tap: "Why?")
- The six lens cards again, now expandable. Each shows: headline, risk level, findings (with "based on evidence", "your data" or "reasoning"), assumptions at risk, fixes (with change type, and a warning when a fix touches something the user said must stay the same), and the early warning signal to watch.
- Clean lenses (`cleanModules`) collapse into one line: "No red flags in: rules, logistics."
- Limited lenses carry their limitation banner; locked and failed lenses stay visible, greyed, with the reason.
- The critic's notes (`critique`): "What the first pass missed" (`missed`), "Weaker than it looks" (`overstated`), and "A challenge to your assumptions" (`founderBeliefChallenge`).

### Layer 3: evidence and theory (one tap: "Show the evidence")
- **Evidence list** (`evidence`), grouped by topic. Each claim shows its source titles and links; unverified claims carry a clear "no source found" tag.
- **Rogers scorecard** (`rogers`): five rows, 1 to 5, with rationale and evidence links; names and explainers from `meta.rogers`.
- **Distance from home** (`modules[].cageDistance` per CAGE dimension from `meta.cage`).
- **About this analysis**: what the user provided vs what the AI guessed (`provenance`), what it cost (`cost.usd`), when it ran, and whether it is a recorded demo (`mode`).

Every finding, risk and score that cites evidence ids links down to layer 3, so a claim is always two taps from its source.

## 5. Local checks (the human step)

**Job:** let a person with local knowledge overrule the desk research.

- One set of checks per market. With several markets, the screen has the market switcher and each market is finalised on its own.
- Intro line: "AI did the research. These calls need someone who knows the market."
- Cards from `humanChecks` (ids h1 to h3; the server always returns three): the question, why the AI cannot judge it, who to ask, and which risk it relates to.
- Each card: **Agree**, **Disagree**, **Not sure** (single choice) plus an optional note.
- Main action: **Finalise the verdict** -> `POST /api/runs/:id/judgements` with `{ market, judgements }` (all three answered).
- The report (screen 4) then shows `finalVerdict` in place of the draft. If the verdict changed, say so on top: "Your local answers changed the verdict from Test first to Adapt."

## 6. Final plan

Screen 4 in its final state, plus:
- **One-page summary** for a cofounder or investor: verdict, commit now, next gate, the money figures, risks with tests, and sources. Printable to PDF.
- **Check another market** (keeps the profile) and **Edit and re-run**.

## 7. Demo

The demo must fit a 3-minute pitch.
- Entry from Start. Shows the note from `meta.demos` ("Illustrative input written as the plan might have looked in 2000").
- The profile shows as one read-only glance (not the six cards), then the replay starts: `GET /api/demo/starbucks-au-2000?pace=150` (fast but readable). A **Skip to verdict** control uses `pace=0`.
- Same Run, Report and Local checks screens. Local checks submit instantly and show the recorded final verdict, labelled as recorded.
- **Climax, after the verdict**: what actually happened. "In 2008 Starbucks closed 61 of its 84 Australian stores" (source: CNBC, July 2018), shown next to the total cost of the cheap tests the app proposed. A strong candidate for motion: 84 store dots, 61 going dark.

## Empty and edge states

| Case | What the user sees |
|---|---|
| No evidence found for a market | Layer 3: "We could not find sources for this market." Confidence shown as low; lenses still run on the user's data, marked "reasoning". |
| Locked lenses | Only "Operations and logistics" can be locked (it needs the product type); the hard minimum covers the other five. |
| No clean lenses | The "No red flags in" line is hidden. |
| Verdict is go | Risk cards become "Watch list" (still with tests, framed as optional). |
| Fewer than 3 risks | Show what there is; no empty slots. |
| Only one market | No tabs. |
| Report link opened later | `GET /api/runs/:id`, straight to section 4 or 6. |

## Accessibility

- The live stream writes to a polite live region, so screen readers hear progress without being flooded.
- Respect reduced motion: the evidence wall and reveals appear without movement.
- Never rely on colour or icons alone: full, limited, locked and every verdict carry a word.
- Chips work by keyboard; sheets trap and return focus.

## Mobile

Same order, single column. The analysis checklist on screen 2 becomes a sticky bottom bar ("4 of 6 full, 2 limited"), expanding into a sheet. Layer 2 and 3 open as full-screen sheets. The market switcher stays sticky on top.

## Later (after the first build)

These are the reasons to come back, in order of value:
1. **Test tracker**: log each cheap test's result against its success metric and kill line; the verdict updates.
2. **"What if" controls** on price and entry mode that re-run the gate live (no AI cost), then offer a re-run.
3. **Send to a local**: a link that opens only the checks for one market, so a founder can ask a contact.
4. **Case library**: famous launches abroad where users guess the verdict before seeing it.
5. A unit economics panel: break-even volume and payback at local prices.

## Open decisions for the visual phase

- The moments that most deserve motion: the evidence wall feeding the six lenses, the verdict reveal, the verdict changing after local checks, the store dots in the demo, the checklist filling as fields are added.

- Whether the Rogers scorecard is a radar or five bars.
- Tone of the verdict colours (kill must not read as an error state).
