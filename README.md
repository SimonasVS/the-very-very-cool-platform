<div align="center">

<img src="docs/readme/hero.webp" alt="Pre-Game, win before you play. Know if your product fits a new country: a verdict, the riskiest assumptions and the cheap tests to run before you commit money. Orbis the astronaut shows the Starbucks Australia 2000 sample verdict, Test first." width="100%">

# Pre-Game 🚀

**Win before you play.** Will your product fit there? Find out before you launch abroad.

An AI analyst that checks whether your product fits a new country's habits, gives you a verdict, and plans the cheap tests to run before you sign a single lease.

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Claude API](https://img.shields.io/badge/Claude_API-web_search-D97757?logo=anthropic&logoColor=white)](https://docs.anthropic.com)
[![Three.js](https://img.shields.io/badge/Three.js-3D_mascot-000000?logo=threedotjs&logoColor=white)](https://threejs.org)
[![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![CoFoundry hackathon](https://img.shields.io/badge/CoFoundry-challenge_I4-6fff00)](#-the-challenge)

**[Try it live: pre-game-gray.vercel.app](https://pre-game-gray.vercel.app)**

[What it does](#-what-it-does) · [See it](#-see-it-in-action) · [How it works](#-how-it-works) · [Theory](#-theory-built-in) · [Quick start](#-quick-start) · [API](#-api)

</div>

---

## 🤔 Why Pre-Game

Starbucks opened in Australia in 2000 and grew to 84 stores. In 2008 it closed 61 of them. Australians already had a mature espresso café culture, and an unchanged US menu read as weaker coffee. That lesson took eight years. The core question, whether locals would switch, could have been tested in weeks with a couple of pilot stores.

Pre-Game is that check. It is the warm-up before the real game: you find out where your plan clashes with local habits while it is still cheap to change.

## ✨ What it does

| | |
|---|---|
| 🗣️ **Describe it once** | Write a few lines about your product, prices and target country. Drop in a pitch deck, price list or photos. Orbis pre-fills the rest and asks only what it is missing, one question at a time. |
| 🛑 **Refuses to guess** | A sufficiency gate blocks or clearly flags any analysis that lacks the input it needs. AI guesses for required fields must be confirmed by you. |
| 🔎 **Researches with sources** | Live web search for the target market. Every claim is cited, or marked unverified. |
| 🧭 **Six lenses, grouped by CAGE** | Habit fit · price and willingness to pay · local preference and entry mode · rules and regulation · operations and logistics · Gen Z early signal. |
| 🚦 **One clear verdict** | 🟢 Go · 🔵 Adapt · 🟠 Test first · 🔴 Kill, with confidence and the reasons behind it. |
| 🧪 **Three cheap tests** | The three riskiest assumptions become tests, each with a cost, a duration and a kill line. |
| 🧑‍🤝‍🧑 **A human has the last word** | Three judgement calls go to someone who knows the country. Their answers can move the verdict, and the report shows how. |

## 📸 See it in action

Real screenshots of the app. The check step uses the built-in sample business; the rest comes from the recorded Starbucks Australia 2000 demo, which runs on illustrative inputs written as the plan might have looked in 2000, not company figures. They were taken before the rename, so the app still says LaunchLab in them.

<table>
  <tr>
    <td width="50%"><img src="docs/readme/start.webp" alt="Start screen: a single text box asking what you make, what you sell it for and where you want to launch, next to Orbis"><br><sub>🚀 <b>Start</b>: one box, no forms.</sub></td>
    <td width="50%"><img src="docs/readme/check-question.webp" alt="Check wizard: Orbis guessed the entry mode is a franchise in Vilnius and asks if that is right, with choice chips"><br><sub>💬 <b>Check</b>: Orbis guesses, you confirm, one question at a time.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/run-verdict.webp" alt="Run screen: a Test first draft verdict next to cited findings from Australian government sites and Wikipedia"><br><sub>🔎 <b>Run</b>: cited findings stream in live.</sub></td>
    <td width="50%"><img src="docs/readme/report.webp" alt="Report: Test first verdict on a Go, Adapt, Test first, Kill scale, and a risk breakdown by lens"><br><sub>📊 <b>Report</b>: verdict scale and where it could break.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/local-check.webp" alt="Local check: a judgement question for Melbourne and Sydney coffee regulars, with who to ask and why the AI cannot judge it"><br><sub>🧑‍🤝‍🧑 <b>Local check</b>: the calls AI can't make, with who to ask.</sub></td>
    <td width="50%"><img src="docs/readme/final-verdict.webp" alt="Final verdict: Kill, with a note that the local answers moved it from Test first to Kill"><br><sub>🔴 <b>Final verdict</b>: local answers moved it from Test first to Kill.</sub></td>
  </tr>
</table>

> [!TIP]
> The Starbucks Australia demo replays a real recorded run (with illustrative inputs), so it costs nothing to watch. Open `/demo` once the app is running.

## 🔧 How it works

```mermaid
flowchart LR
    A["🗣️ Intake<br/>text + files"] --> B{"🛑 Sufficiency gate"}
    B -- missing input --> A
    B -- enough --> C["🔎 Research<br/>web search, cited"]
    C --> D["🧭 Six lenses<br/>grouped by CAGE"]
    D --> E["🚦 Critic<br/>draft verdict + 3 cheap tests"]
    E --> F["🧑‍🤝‍🧑 Three local checks"]
    F --> G["✅ Final verdict"]
```

Each target market runs in parallel. A failed lens or market does not stop the rest, and the report says what is missing.

## 🎓 Theory built in

| Theory | Where it shows up |
|---|---|
| 🌍 CAGE distance (cultural, administrative, geographic, economic) | Organises the six lenses |
| 📈 Rogers's attributes (compatibility, trialability and the rest) | 1 to 5 scorecard behind every verdict |
| 🧩 Types of innovation, 4Ps (product, process, position, paradigm) | Every fix and adaptation is labelled with its type |
| 🛠️ Houde and Hill: what do prototypes prototype? | Every cheap test is a role, look and feel, implementation or integration prototype |
| 🪚 The jagged frontier | AI does the cited desk research; three human checks decide the final verdict |
| 📱 Gen Z angle | Early signal lens, and how to read young customers' online verdict during each test |

## 💶 Plans

| | Plan | Price | What you get |
|---|---|---|---|
| 🟢 | **Fit check** | 149€ + VAT | Will it fit, and what to test first |
| 🚀 | **Launch plan** | 499€ + VAT | The full plan to launch it there |

## 🏁 Quick start

Needs Node.js 20.9 or newer and a Claude API key.

```bash
git clone https://github.com/SimonasVS/the-very-very-cool-platform.git
cd the-very-very-cool-platform
npm install
cp .env.example .env.local   # add your key, or run `ant auth login`
npm run dev                  # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Start the app locally |
| `npm test` | Run the test suite (Vitest) |
| `npm run typecheck` | Type check with `tsc` |
| `npm run lint` | Lint with ESLint |
| `npm run record-demo starbucks-au-2000` | Make one real run and save it to `fixtures/` for the free demo replay |

<details>
<summary>⚙️ Optional settings in <code>.env.local</code></summary>

| Variable | What it does |
|---|---|
| `ANALYSIS_MODEL` | Claude model for the analysis (defaults to `claude-opus-5-5`) |
| `MAX_SEARCHES_PER_MARKET` | Web searches per target market |
| `RECORD_RUNS` | Set to `1` to save every live run as a replayable recording in `.data/cassettes` |

</details>

## 🔌 API

<details>
<summary>Endpoints</summary>

| Endpoint | What it does |
|---|---|
| `POST /api/intake` (form data: `pitch`, `files`) | Pre-fills a profile from a description and documents (PDF, CSV, TXT, images), with where each value came from |
| `POST /api/gate` `{ profile, provenance? }` | Which analyses can run, which are limited, and what to add. AI guesses for required fields must be confirmed. No AI call |
| `GET /api/meta` | Labels, explainers and option lists for every id, limits, and demo cases |
| `POST /api/runs` `{ profile, provenance }` | Starts a run. Server-Sent Events: `run_started`, `stage`, `progress`, `finding`, `module_start`, `module`, `module_failed`, `blocked`, `verdict`, `cost`, `done` (with the full report), `error`. A failed module or market does not stop the rest. Returns 422 with the missing fields if the input is insufficient |
| `GET /api/runs/:id` | The saved report |
| `POST /api/runs/:id/judgements` `{ market, judgements }` | The three human answers. Streams the final verdict |
| `GET /api/demo/:case?pace=ms` | Replays a recorded real run (free). Case: `starbucks-au-2000`. `pace=0` skips straight through |

</details>

## 📂 Project structure

```
src/
├── app/                 # Next.js routes: start, /check, /run, /runs/:id, /demo, and the API
├── components/
│   ├── check/           # one-question-at-a-time intake wizard
│   ├── run/             # live run view with streaming findings
│   ├── report/          # verdict scale, risk radar, test timeline, local checks
│   ├── start/           # landing page sections
│   └── mascot/          # Orbis: cut-out video, 3D model and the Launch plan rig
└── lib/
    ├── domain/          # schema, sufficiency gate, theory and lens prompts
    ├── pipeline/        # intake, research, analysis, run orchestration
    └── llm/             # Claude client, spend tracker, record and replay
fixtures/                # the recorded Starbucks Australia 2000 demo
docs/ux-structure.md     # screens, flow and states for the front end
```

## 🏆 The challenge

Built for the CoFoundry hackathon, challenge I4: *"A product the new country doesn't want"*. Help a company test cheaply whether its product fits a new country's habits before a full-scale launch. Reference case: Starbucks in Australia, 2000 to 2008.

## 🧑‍🚀 Meet Orbis

<img src="docs/readme/orbis.png" alt="Orbis, a fuzzy-helmeted astronaut mascot" width="120" align="right">

Orbis is the analyst you talk to. It asks the questions, reads the research and hands you the verdict. On the Launch plan it gets a 3D data ring, because it is doing more work.

<br clear="right">

---

<div align="center">
<sub>Made with ☕ and Claude by Team Tema · CoFoundry hackathon 2026</sub>
</div>
