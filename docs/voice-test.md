# Testing the room and voice with real people

The one acceptance check nobody has run yet: **two pairs hold separate
conversations at two desks, hear the same proposal, then hear everyone at
kick-off, on four real microphones.** Everything below has only been run
with Chromium's fake microphone on one machine.

With two people you can still test most of it (steps marked *2+*).

## Before anyone joins: put it somewhere they can reach

Browsers only give a page the microphone on `https://` or on `localhost`. A
friend opening `http://192.168.x.x:8787` on your Wi-Fi will get the game but
not voice. So the server needs an HTTPS address.

On the machine that will host (Node 22.13 or newer):

```bash
git pull
```

```bash
npm install
```

```bash
npm run host
```

That builds the client and serves everything on port 8787. Then, in a second
terminal, give it an HTTPS address. The quickest way is a tunnel, for example
Cloudflare's (no account needed for a temporary one):

```bash
cloudflared tunnel --url http://localhost:8787
```

It prints an `https://….trycloudflare.com` address. Open that address
yourself (not `localhost`), create the room there, and send friends the
invite link from the "Copy invite link" button.

**Not verified:** I could not open a tunnel from the environment this was
built in, so the tunnel step itself is untested by me. The game's own side
of it is ordinary: one HTTP port, and a WebSocket on `/ws` of the same
address. Any HTTPS proxy or tunnel that forwards WebSockets should do
(`ngrok http 8787` is another).

### If two people cannot connect

Voice goes straight between browsers. Most home networks allow that; some
mobile, office and university networks do not. When two browsers cannot
reach each other, the voice panel shows that person as **cannot connect**
after about twenty seconds, and the minutes record it. The game itself keeps
working for both of them.

The fix is a relay (a TURN server), which this project does not include.
If you have one, start the server with it:

```bash
FC_ICE_SERVERS='[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:YOUR_TURN_HOST:3478","username":"USER","credential":"PASSWORD"}]' npm run host
```

For tonight, a phone call alongside the game is a fine fallback, and the
"cannot connect" line is itself a result worth reporting.

## The sitting (about 15 minutes)

Use headphones. Nothing has been done about a speaker feeding its own
microphone beyond the browser's built-in echo cancellation, and that is
untested.

"Or start on Thursday" on the first screen is the short version (about ten
minutes, starts after Tuesday's match). "Create room" is the whole week
(about 20 minutes with talking). Before each match everyone picks how to
take it: watch it (about four and a half minutes), highlights (about two and
a half) or just the result. The most picked way is used, so for a voice test
pick "Watch it": the match is when everyone is in one channel.

1. *2+* **In the lobby**, everyone clicks **Join voice** and allows the
   microphone. The voice panel lists every other person; each should read
   **connected** within a second or two. Everyone can hear everyone here.
   - Does each person's own meter light up when they speak?
   - Does a ring appear round a person in the room when you hear them?
2. *2+* **Open the meeting** (or go on to Thursday in the demo). Everyone
   starts at the table and still hears everyone.
3. *2+* **One person walks to a desk.** Their voice should fade out for the
   people at the table as they go, and the panel should say "Nobody is close
   enough to hear you".
4. **Two pairs, two desks.** One pair to the recruitment desk (left), the
   other to the analyst's desk (right). Each pair talks.
   - Can each pair hear itself?
   - Can either pair hear anything at all of the other?
   - Does the panel say "Heard by" the right name?
5. *2+* **"Come and look at this."** Whoever runs a department stands at its
   station and asks someone to walk over. The visitor should see that
   department's reports while the holder is there, and lose them when the
   holder walks away.
6. *2+* **The TV.** Someone walks to the TV and puts a clip on. Does anyone
   elsewhere notice, and do they walk over?
7. *2+* **Ring the bell** from a desk. Everyone should hear a chime and then
   hear everyone for twenty seconds, wherever they stand. Then desks are
   private again.
8. *2+* **Propose something** at the table while others are at desks.
   Everyone should hear the proposer for as long as the vote is open, and be
   able to vote from where they are.
9. *2+* **Mute.** Press M or the button. Others should see the muted
   microphone on your seat and on your name in the room, and hear nothing.
10. *2+* **Kick off.** Everyone should be in one channel for the match, with
    nobody dropped on the way in.

## What to send back

At any point, **Copy test report** (top bar) puts the whole sitting on the
clipboard as text: room, versions, who was where, every voice connection's
state, who waited and who read what, the decisions and the minutes. One
person's copy at the end is enough; if voice misbehaved, a copy from each
person is better, since each browser reports its own connections.

Beyond the report, the things only people can say:

- Echo, delay, clipped words, or volume that jumps as someone walks.
- Whether twenty seconds of bell is too long or too short.
- Whether anyone walked over to a friend unprompted, or everyone just stayed
  at the table.
- Whether reading at a station while others talk elsewhere felt like being
  left out, or like having something of your own.
- What device and browser each person used (the report records it for
  whoever copies it).

## Known before you start

- Phones: the room is drawn small. Tap the name plates to walk.
- Safari and Firefox have not been tried at all.
- There is no push-to-talk, no microphone picker and no per-person volume.
  The browser's default microphone is used.
- If a browser will not start sound until the page is clicked, the voice
  panel shows a button saying so.
- A connection that drops is retried after about eight seconds without
  anyone doing anything.
