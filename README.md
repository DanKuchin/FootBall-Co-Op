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

The server owns the truth. Browsers send intentions (`propose`, `vote`) and
render confirmed state. The simulation works in pitch metres; only
`client/src/pitch/projection.ts` knows about the angled camera.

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

## Not in this milestone

- Rooms live in server memory. Restarting the server ends them; saves arrive
  with the later persistence milestone.
- The match engine is a small placeholder model (shape, pressing, passing,
  through balls, shots, simple restarts). It has no fouls, offside calls,
  corners or substitutions.
- "Kick off" and "Reset passage" are individual test controls, not board
  decisions.
- No voice, boardroom, transfers or club content yet.
