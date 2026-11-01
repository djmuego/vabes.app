# W95 — Clan Vabes: owl team = real agents, owlets = real sub-agents (owner 01.11) — P1, design by strong model

## Brand decision (owner, 01.11)
- The brand is **Vabes**. The owl is one of the agents, not the brand.
- Wake word / call sign of the main owl = **«Вайбис» / "Vabes"**: saying it opens the microphone (replaces the previous call sign from W89). RU and EN recognition variants: вайбис, вайбс, vabes, vibes. Keep the owl's own name (Sofa etc.) for dialogue.
- Story: Vabes is a clan of owls that writes and fixes code. More owls are hired when more hands are needed.

## Idea, transformed into a product rule
The owls on screen are a live picture of the real team, never decoration:
| Owl | Role | Bound to (real source) |
|---|---|---|
| White owl (Sofa, main) | Architect | planner/architect lane (C / O) and the owner chat |
| Owl 2 | Builder | implementer lanes (Cursor K, Codex implement) |
| Owl 3 | Reviewer | review lanes / review verdicts on BOARD |
| Owl 4 | Tester / QA | test & smoke runs, gates |
| Owlet (small) | Sub-agent | a sub-agent spawned by any lane (Claude Code Task/sub-agent, Codex sub-agent, Hermes delegate) |
New owl = registry entry (W94 `app/mascot/family.mjs`) + role + art. Unbound owls stay hidden; no fake activity.

## Behaviour on the main screen (Overview)
1. Each active lane shows its role owl near its card; idle lanes' owls sit on a shared "branch" at the top, dimmed.
2. Sub-agent appears → a small owlet hatches/flies out from the parent owl, sits next to it with a tiny label (task name ≤24 chars), shows the same state icons (working / waiting / done / error). Done → owlet flies back into the parent and disappears. Error → owlet stays with a red mark until acknowledged.
3. Limits: max 6 owlets visible, then "+N" chip; animations pause off-screen and in Quiet mode; no sound for owlets (only the parent's quiet landing chirp, W94 rules).
4. Click an owl/owlet → side panel with the lane/sub-agent: task, branch, last 5 log lines, stop button only where the provider supports it.
5. Interaction between owls is driven by real events only: review handoff (Builder passes a "scroll" to Reviewer), test start (QA owl looks at a timer), architect decision (white owl nods/stamps). One short gesture per event, rate-limited.

## Data
- Sub-agent detection is honest: only from evidence in session logs/transcripts (e.g. Claude Code sub-agent tool calls, Codex sub-agent events, Hermes delegate records). Unknown → no owlet. Detection module `app/lib/subagents/detect.mjs` with fixtures per vendor; tests.
- Role binding per lane in project settings (default by vendor/role field), editable.

## Model routing
- UX/choreography and role-event table: **model: opus** (strong) — after W94 choreography, same review.
- Detection + engine slices: Cursor K (composer), one vendor per slice.
- QA list: cheap model.

## PASS
Fixture tests: spawn/finish/error of sub-agents per vendor → correct owlet lifecycle; caps (+N); no owlet without evidence. Browser: 3 lanes + 4 sub-agents render without overlap on 1280 and 390 widths; Quiet mode silent and still. Owner live test on the real board.

## Order
W91 → N2-1/N2-2 → W94 handoff → **W95 clan** → persona → W93.
