# Fit check

Helps a company test cheaply whether its product fits a new country's habits, before it opens at full scale.

You describe the product, your numbers and the country. The app researches the market with live web search, runs six analyses, and returns a verdict (go, adapt, test first or kill). It turns the three riskiest assumptions into cheap tests, each with a cost, a duration and a kill line. A person with local knowledge then answers three judgement calls before the verdict is final.

## Theory built in

| Theory | Where it shows up |
|---|---|
| CAGE distance (cultural, administrative, geographic, economic) | Organises the six analysis modules |
| Rogers's attributes (compatibility, trialability and the rest) | 1 to 5 scorecard behind every verdict |
| Types of innovation, 4Ps (product, process, position, paradigm) | Every fix and adaptation is labelled with its type |
| Houde and Hill: what do prototypes prototype? | Every cheap test is a role, look and feel, implementation or integration prototype |
| The jagged frontier | AI does the cited desk research; three human checks decide the final verdict |
| Gen Z angle | Early-signal module, and how to read young customers' online verdict during each test |

Reference case: Starbucks in Australia, 2000 to 2008.

## How a run works

```
intake (text + files)  ->  sufficiency gate  ->  per market, in parallel:
   research (web search, every claim cited or marked unverified)
   -> 6 modules (structured output, cached shared context)
   -> critic: verdict, Rogers scores, 3 risky assumptions -> 3 cheap tests, 3 human checks
-> human answers the 3 checks -> final verdict
```

Code map:

- `src/lib/domain/schema.ts`: every data shape (profile, evidence, module result, verdict, report, stream events)
- `src/lib/domain/sufficiency.ts`: deterministic input gate (hard minimum, per-module full, limited or blocked, with reasons)
- `src/lib/domain/theory.ts`: the advisor playbook and module definitions (the prompts)
- `src/lib/pipeline/`: intake, research, modules and verdict, orchestration
- `src/lib/llm/`: Claude client, spend tracker with a per-run limit, record and replay
- `src/app/api/`: HTTP endpoints
- `docs/ux-structure.md`: screens, flow and states for the front end

## API

| Endpoint | What it does |
|---|---|
| `POST /api/intake` (form data: `pitch`, `files`) | Pre-fills a profile from a description and documents (PDF, CSV, TXT, images), with where each value came from |
| `POST /api/gate` `{ profile, provenance? }` | Which analyses can run, which are limited, and what to add. AI guesses for required fields must be confirmed. No AI call |
| `GET /api/meta` | Labels, explainers and option lists for every id, limits, and demo cases |
| `POST /api/runs` `{ profile, provenance }` | Starts a run. Server-Sent Events: `run_started`, `stage`, `progress`, `finding`, `module_start`, `module`, `module_failed`, `blocked`, `verdict`, `cost`, `done` (with the full report), `error`. A failed module or market does not stop the rest. Returns 422 with the missing fields if the input is insufficient |
| `GET /api/runs/:id` | The saved report |
| `POST /api/runs/:id/judgements` `{ market, judgements }` | The three human answers. Streams the final verdict |
| `GET /api/demo/:case?pace=ms` | Replays a recorded real run (free). Case: `starbucks-au-2000`. `pace=0` skips straight through |

## Develop

```
npm install
cp .env.example .env.local   # add your key, or run `ant auth login`
npm run dev
npm test
npm run record-demo starbucks-au-2000   # one real run, saved to fixtures/ for the demo replay
```
