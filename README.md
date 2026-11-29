# Co-op Football Management

A browser game where two to four friends run a football club by vote. This
repository currently holds **Milestone 1** of the build plan: a room, a pitch
and one real vote.

Two friends open a room on separate devices and watch the same passage of
football. One proposes "Drop defensive line", the other votes yes, and both
see the defenders move. Refreshing a browser returns it to the same seat, with
the correct score, clock, positions and instruction.

## Run it

Requires Node 22 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173, create a room, and open the invite link in a
second browser (or a private window) to join as a second board member. Each
browser profile holds one seat per room, so two tabs in the same profile are
the same person.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Simulation, voting-rule, room and WebSocket tests |
| `npm run typecheck` | Type-check every package |
| `npm run build` then `npm start` | Build the client and serve everything from one port (`PORT`, default 8787) |
| `npm run sim:stats` | Run the passage many times with a high and a deep line and print match statistics |

For a private deployment, run `npm run build` and `npm start` behind any HTTPS
proxy that forwards WebSockets. The client connects to `/ws` on the same
origin, so no further configuration is needed.

## Layout

| Folder | Responsibility |
|---|---|
| `shared/` | Protocol messages, voting thresholds and constants used by every package |
| `sim/` | Deterministic football simulation. Runs on the server only |
| `scenario/` | Versioned JSON content: teams and the seeded test passage |
| `server/` | Room server: membership, permissions, clock, ballots and event order |
| `client/` | React UI and the Phaser pixel-art pitch |
| `playtest/` | Scripted four-person session for checking a build |

The server owns the truth. Browsers send intentions (`propose`, `vote`) and
render confirmed state. The simulation works in pitch metres; only
`client/src/pitch/projection.ts` knows about the angled camera.

All art is generated in code for now. The stadium, grass and markings are
painted pixel by pixel in `client/src/pitch/stadium.ts`, players in
`sprites.ts`, board-member portraits in `client/src/PixelAvatar.tsx`. The
interface uses two self-hosted pixel fonts (Silkscreen and Pixelify Sans, both
under the SIL Open Font License).

## Playtest script

`playtest/four-friends.cjs` plays a session as four people on four different
screen sizes: one hosts, one reads everything first, one votes from the
keyboard on a small laptop, one arrives late and refreshes mid-vote. It checks
the things an observer would look for (can you vote without looking away from
the match, does a latecomer understand why she cannot vote, does a 2-2 split
keep the plan, do all four browsers agree) and saves what each person saw.

```bash
node playtest/four-friends.cjs
```

It needs the dev server running and Playwright with Chromium available; it is
not installed by `npm install`.

## Rules implemented

- A proposal shows the exact action. The proposer counts as one yes.
- Passing needs 2 of 2, 2 of 3 or 3 of 4. A tie or an expired vote (30 seconds)
  keeps the current plan.
- Eligible voters are fixed when the ballot opens, so someone leaving cannot
  turn a failed tally into approval. Votes are final.
- An approved instruction is applied to the simulation once, keyed by ballot
  id. Repeated votes or retried messages change nothing.
- Players react to an instruction individually. The captain moves first; the
  rest follow over the next few seconds.
- A disconnect leaves the clock running. The member resumes with a full
  snapshot of the live state.
- Anyone can click the pitch to point at a spot. Everyone sees the pin in that
  member's colour. Pointing is individual and is not recorded.
- A formal vote is announced across the top of the TV with its countdown, and
  can be cast there or with the Y and N keys.

## Not in this milestone

- Rooms live in server memory. Restarting the server ends them; saves arrive
  with the later persistence milestone.
- The match engine is a small placeholder model (shape, pressing, passing,
  through balls, shots, simple restarts). It has no fouls, offside calls,
  corners or substitutions.
- "Kick off" and "Reset passage" are individual test controls, not board
  decisions.
- No voice, boardroom, transfers or club content yet.
