# LUNA-FIRST-MEMORY v2 — Luna releases must not wait for RAM (chief architect, 2026-11-03 04:20 +07)

v2 replaces v1 (03:30). Change: the pause is a dedicated MEMHOLD, never the owner's HOLD; release restarts lanes; Opus counts as Luna priority. Slice 2 (b1d0b33, "HOLD memory STOP sync") must be reworked to v2 before GO.

## Fact
03.11 night: Luna RELEASE rc158/rc159 BLOCKED repeatedly — the Luna stand/gate needs >= 4.5 GB free; the machine had 1.8–3.6 GB with 8–11 lanes working. Luna is priority #1 (owner, deadlines).

## Owner decision (03.11 ~04:00, chief-architect chat)
"If someone needs more RAM, put some loops on pause until it completes." This authorizes automatic, temporary pauses for memory. It does not authorize stopping a lane mid-iteration or killing processes.

## Behaviour
1. Pure module `app/lib/memory-priority.mjs` (slice 1, done d901870): input = lanes with project priority (Luna = 1, lane #5 Opus = 1 because it plans for Luna, WebMoon = 2, Red Hub = 3, Vabes = 4 unless an override file says otherwise), state, memMB (A6), waitingGate {lane, needMB, sinceMs}; output = the minimum ordered set of lanes to pause until freeMB >= needMB + 512 — idle lanes first, then lowest priority; never the waiting lane; never a lane inside its own release gate.
2. **Pause = a STOP file whose first line is `MEMHOLD <lane>/<item> <ISO time>`.** The runner exits after its current iteration (normal STOP semantics). Board label: «пауза: память нужна выпуску Луны» — never «ждёт решения владельца».
3. **Release** (gate passed, or 45 min maximum): the monitor deletes **only** files whose first line starts with `MEMHOLD` and starts those lanes through `startLane`, 20 s apart, Luna lanes first. BOARD lines `MEMORY-HOLD <lanes> for <lane>/<item>` and `MEMORY-RELEASE <lanes>`.
4. `RESTART` files never lift a MEMHOLD or an owner HOLD; a MEMHOLD never overwrites an existing STOP/HOLD file.
5. A6 shows this as a proposal on the board until the slice is live; after that it acts by itself (owner decision above).
6. Never kills, never touches owner applications.

## Acceptance
node:test with the 03.11 fixture (free 1.8 GB, need 4.5 GB, 11 lanes) pauses the minimum set, Luna untouched; release deletes only MEMHOLD files and starts lanes 20 s apart; an owner HOLD survives the whole cycle; a RESTART file does not lift MEMHOLD.
