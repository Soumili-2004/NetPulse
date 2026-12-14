# NetPulse – Network Outage & Incident Simulator
A frontend-only NOC-style dashboard that simulates failures in a 10-component infrastructure and shows how outages propagate. **Simulation only** – no real network calls.

## Problem & objectives
Outages cascade through dependencies. NetPulse makes that visible: model infrastructure as a graph, fail a node, see impact, track incidents, review logs and analytics.

## Technologies
HTML5, CSS3, SVG, Vanilla JS (ES6+), LocalStorage. No frameworks, no backend, no modules (plain `<script>` tags), so **double-click `index.html`** to run. Tests: open `tests.html`.

## Features
Dashboard metrics · SVG topology (zoom, legend, click-to-inspect) · fail/recover/degrade/maintain with validation · BFS propagation · automatic incidents (P1–P4, status workflow, search/filter) · event log (search, filter, CSV export) · analytics (CSS bar charts) · simulation (start/pause/resume/reset, random events, 4 scenarios) · toasts · responsive layout · persistence.

## Structure
```
netpulse/
├── index.html  tests.html
├── css/style.css        design system, topology, responsive rules
└── js/
    ├── data.js          components, dependencies, scenarios
    ├── networkEngine.js graph, evaluation, BFS, validation (no DOM)
    ├── core.js          state, incidents, event log, CSV, analytics, LocalStorage (no DOM)
    ├── app.js           rendering, navigation, simulation timers
    └── tests.js         vanilla assertion tests
```
(Consolidated from the suggested 9 JS / 5 CSS files to keep the project small; core.js sections map to incidentManager / eventLogger / analytics / storage.)

```mermaid
flowchart LR
  UI[app.js UI + sim timers] -->|act, setIncidentStatus| Core[core.js state]
  Core -->|evaluate, impact, validate| Engine[networkEngine.js]
  Engine --> Data[data.js graph]
  Core --> LS[(LocalStorage)]
  Core -->|events| UI
  Tests[tests.js] --> Core
```

## Graph & dependency direction
Each component lists what it **depends on** (`req` required, `opt` optional). The engine inverts this into an adjacency list: if A depends on B, then `dependents[B]` contains A (e.g. `db: [api, pay]`).

## Evaluation rule (`evaluate`)
1. Own state failed/maintenance/unknown → that state.
2. Any **required** dependency failed/maintenance → **failed (impacted)**.
3. Own state degraded, a required dep degraded, or an **optional** dep not operational → **degraded**.
4. Else operational.
So the API Gateway (needs LB, Auth, DB) fails if any one is down; losing only the Cache merely degrades it. Statuses are *recomputed from stored base states*, so there is no stale "affected" data.

## BFS & propagation
`impact(base, id)` runs BFS from the failed node over `dependents`, recording depth and keeping nodes whose evaluated state is impacted. This is the propagation sequence shown in the UI.
```mermaid
flowchart TD
  A[Action requested] --> B{validate}
  B -- invalid --> X[Toast message, no change]
  B -- ok --> C[Set base state]
  C --> D[evaluate before/after]
  D --> E[Log every status change]
  E --> F[BFS impact sequence]
  F --> G{fail and no active incident?}
  G -- yes --> H[Create incident]
  G -- no --> I
  H --> I[Resolve incidents whose component is no longer failed]
  I --> J[Save + re-render]
```

## Recovery
Recovery sets one base state, then re-evaluates everything. Dependents return only when all required dependencies are up; independent failures and maintenance stay untouched.

## Incidents
Created on direct failure (one active incident per component). Severity = criticality (critical→P1 … low→P4), raised one level if ≥3 services are impacted. Status: Open → Investigating → Monitoring → Resolved. Auto-resolved on recovery; manual resolve is refused while the component is still failed.

## LocalStorage
Key `netpulse.v1` stores base states, timestamps, incidents, logs (capped at 500), counters and sim settings. On load the shape and every status are validated; corrupt data falls back to defaults. Simulation never auto-resumes after refresh.

## Run
Open `index.html`. Tests: open `tests.html`, or in Node:
`node -e "const vm=require('vm'),fs=require('fs');['data','networkEngine','core','tests'].forEach(f=>vm.runInThisContext(fs.readFileSync('js/'+f+'.js','utf8')));console.log(NP.runTests())"`

## Test plan
"Auto" = covered by `tests.js` (18 assertions, run in Node: all PASS; **not yet run in a browser**). "Manual" = not yet executed; record Actual/Pass yourself.

| ID | Description | Input | Expected | Type | Actual / Pass |
|---|---|---|---|---|---|
| TC01 | Initial dashboard | Load fresh | 10 total, 10 operational, 100%, Healthy | Manual | |
| TC02 | All operational | Start state | No failed/degraded | Auto T01 | PASS (Node) |
| TC03 | Single failure | Fail Cache | Cache failed; Web/API degraded | Auto T08 | PASS (Node) |
| TC04 | Critical failure | Fail Database | Banner Critical; P1 incident | Auto T09 | PASS (Node) |
| TC05 | Propagation | Fail Database | API, Payment, Email impacted | Auto T02/T11 | PASS (Node) |
| TC06 | Recovery | Recover Database | All restored | Auto T03 | PASS (Node) |
| TC07 | Recovery, other dep failed | Fail DB+Auth, recover DB | API stays failed | Auto T04 | PASS (Node) |
| TC08 | Multiple dependencies | Fail Auth only | API failed, DB-only services fine | Auto T04 | PASS (Node) |
| TC09 | Fail failed component | Fail DB twice | Rejected with message | Auto T05 | PASS (Node) |
| TC10 | Recover operational | Recover DB | Rejected | Auto T06 | PASS (Node) |
| TC11 | Maintenance | Maintain Cache, then fail | Fail rejected; state kept | Auto T07 | PASS (Node) |
| TC12 | Incident creation | Fail DB | INC-001 created | Auto T09 | PASS (Node) |
| TC13 | Duplicate prevention | Fail already-failed comp | One incident only | Auto T05/T10 | PASS (Node) |
| TC14 | Incident resolution | Recover DB | Resolved + resolution time | Auto T09/T18 | PASS (Node) |
| TC15 | Incident filtering | Search "INC", filter P1 | Matching rows only | Manual | |
| TC16 | Log generation | Fail DB | Direct + propagation entries | Auto T12 | PASS (Node) |
| TC17 | CSV export | Click Export | File with header + rows | Auto T12 (content); button manual | |
| TC18 | Persistence | Fail DB, refresh | State, incident, logs remain | Manual (T14 covers load) | |
| TC19 | Corrupted storage | Set key to `{bad` | Defaults load, no crash | Auto T13 | PASS (Node) |
| TC20 | Pause/Resume | Start, Pause, Resume | No events while paused | Manual | |
| TC21 | Reset | Reset | Clean state | Auto T16 | PASS (Node) |
| TC22 | Random failure | Random failure ×N | Never >3 direct failures | Auto T15 | PASS (Node) |
| TC23 | Responsive | Resize <800px | Nav scrolls, panel stacks | Manual | |
| TC24 | Empty states | Fresh load, open Incidents/Logs/Analytics | Helpful empty messages | Manual | |

## Manual checklist
- [ ] Each sidebar page opens · [ ] Every button works · [ ] Toasts appear · [ ] Topology matches dashboard counts · [ ] Scenarios 1–4 run · [ ] Refresh keeps data · [ ] Mobile layout usable

## Known limitations
Component-based availability only; durations are wall-clock; no topology drag/pan; scenarios are fixed scripts; one browser's LocalStorage only; layout/visual checks not yet done in a real browser.

## Future enhancements
Pan/drag nodes, editable topology, severity rules editor, drill-down incident timeline, import/export JSON state, ES modules + dev server.
