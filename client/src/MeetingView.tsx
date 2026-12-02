import { useEffect, useState } from 'react';
import { MAX_MEMBERS, money, type DealView, type PreferencesView, type TrainingId } from '@fc/shared';
import { connection, type ConnState } from './connection';
import { PixelAvatar } from './PixelAvatar';
import { VoiceBar } from './room/VoiceBar';
import { Minutes, ROLE_SHORT, Seats, Standing, mmss, roleHolder } from './parts';


/** Set once this browser has seen the secretary's handover in the lobby. */
let sawHandover = false;
export const hasSeenHandover = () => sawHandover;

/** Before the meeting: read the situation, take a department, open the meeting. */
export function LobbyView({ state }: { state: ConnState }) {
  sawHandover = true;
  const room = state.room!;
  const you = state.you!;
  const online = state.status === 'online';
  const here = room.members.filter((m) => m.connected).length;
  return (
    <div className="lobby-room">
      <section className="panel handover">
        <h3 className="plate">From the club secretary</h3>
        {room.handover.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>

      <section className="departments">
        <h3 className="plate">Take a department</h3>
        <p className="muted">
          Each department gets its own reports. With fewer than four of you, the spare ones are shared out when the
          meeting opens. Whatever you run, you have one vote.
        </p>
        <div className="dept-grid">
          {room.roles.map((role) => {
            const holder = roleHolder(room.roles, room.members, role.id);
            const mine = holder?.id === you.memberId;
            return (
              <article key={role.id} className={`dept${mine ? ' mine' : ''}${holder && !mine ? ' taken' : ''}`}>
                <h4>{role.title}</h4>
                <p className="dept-q">First question: {role.question}</p>
                <div className="dept-foot">
                  {holder ? (
                    <span className="dept-holder">
                      <PixelAvatar seat={holder.seat} size={26} /> {mine ? 'Yours' : holder.name}
                    </span>
                  ) : (
                    <span className="muted">Nobody yet</span>
                  )}
                  <button
                    className="btn small"
                    disabled={!online || (!!holder && !mine)}
                    onClick={() => connection.send({ type: 'claim_role', role: role.id })}
                  >
                    {mine ? 'Give it up' : `Take ${ROLE_SHORT[role.id]}`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <aside className="side">
        <Seats members={room.members} youId={you.memberId} ballot={null} seats={MAX_MEMBERS} />
        <Standing standing={room.standing} />
        {/* Before the clock starts is the time to find out whether everyone can hear everyone. */}
        <VoiceBar room={room} youId={you.memberId} bell={false} />
        <section className="panel">
          <h3 className="plate">Ready?</h3>
          <p>
            {here < 2
              ? 'You can look around alone, but every decision needs a vote of at least two. Send the invite link first.'
              : `${here} of you are here. Opening the meeting starts the clock on the offer.`}
          </p>
          <button className="btn primary wide" disabled={!online} onClick={() => connection.send({ type: 'open_meeting' })}>
            Open the meeting
          </button>
        </section>
        <Minutes log={room.log} />
      </aside>
    </div>
  );
}

export function Deal({ deal }: { deal: DealView }) {
  return (
    <article className={`deal ${deal.status}`} data-testid={`deal-${deal.id}`}>
      <h4>{deal.title}</h4>
      <ul>
        {deal.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <p className="deal-status">
        {deal.statusText}
        {deal.secondsLeft !== null && <b> · {mmss(deal.secondsLeft)}</b>}
      </p>
    </article>
  );
}

const TRAINING_CHOICES: Array<[string, string]> = [
  ['', 'No preference'],
  ['none', 'No focus'],
  ['recovery', 'Recovery'],
  ['restDefence', 'Rest defence'],
  ['buildup', 'Playing out'],
];

/** Thursday: each member's own view, lodged privately before anyone talks. It binds nobody. */
export function OwnView({ prefs, online }: { prefs: PreferencesView; online: boolean }) {
  const [pair, setPair] = useState('');
  const [training, setTraining] = useState('');
  const [editing, setEditing] = useState(false);
  const mine = prefs.mine;
  const lodge = () => {
    const [a, b] = pair ? pair.split('+') : [null, null];
    connection.send({ type: 'prefer', a: a ?? null, b: b ?? null, training: (training || null) as TrainingId | 'none' | null });
    setEditing(false);
  };
  const pass = () => {
    connection.send({ type: 'prefer', a: null, b: null, training: null });
    setEditing(false);
  };
  // The server sends the time left when something changes; count it down in between.
  const [opensIn, setOpensIn] = useState(prefs.opensInSec);
  useEffect(() => {
    setOpensIn(prefs.opensInSec);
    if (prefs.opensInSec <= 0) return;
    const started = Date.now();
    const timer = setInterval(() => setOpensIn(Math.max(0, prefs.opensInSec - Math.round((Date.now() - started) / 1000))), 500);
    return () => clearInterval(timer);
  }, [prefs.opensInSec, prefs.waitingFor.length]);
  const label = !mine
    ? ''
    : !mine.pair && !mine.training
      ? 'no preference'
      : `${mine.pair ? (prefs.pairs.find((p) => p.a === mine.pair![0] && p.b === mine.pair![1])?.label ?? 'a pair') : 'no preference on the pair'}; ${TRAINING_CHOICES.find(([v]) => v === (mine.training ?? ''))![1].toLowerCase()} on training`;
  return (
    <section className="panel own-view" data-testid="own-view">
      <h3 className="plate">Your own view first</h3>
      {mine && !editing ? (
        <>
          <p data-testid="own-view-lodged">
            Lodged: <b>{label}</b>. Nobody sees this until the team sheet is in.
          </p>
          <button className="link" onClick={() => setEditing(true)}>
            Change it (only until the board starts voting)
          </button>
        </>
      ) : (
        <>
          <p>
            Before anyone talks: read your desk, then say who should play centre-back on Saturday and what we should
            train. It is private and it binds nobody.
          </p>
          <label className="field">
            <span>Centre-backs</span>
            <select aria-label="Centre-backs" value={pair} onChange={(e) => setPair(e.target.value)}>
              <option value="">No preference</option>
              {prefs.pairs.map((p) => (
                <option key={p.label} value={`${p.a}+${p.b}`}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Training</span>
            <select aria-label="Training" value={training} onChange={(e) => setTraining(e.target.value)}>
              {TRAINING_CHOICES.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary wide" disabled={!online} onClick={lodge}>
            Lodge my view
          </button>
          {!mine && (
            <button className="btn wide" data-testid="no-preference" disabled={!online} onClick={pass}>
              No preference: let the board talk
            </button>
          )}
        </>
      )}
      {prefs.waitingFor.length > 0 && (
        <p className="muted small" data-testid="own-view-deadline">
          Voting opens when everyone here has answered (waiting for {prefs.waitingFor.join(' and ')}), or in {opensIn} seconds whatever happens.
        </p>
      )}
    </section>
  );
}
