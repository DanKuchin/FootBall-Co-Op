import { Suspense, lazy, useEffect, useState } from 'react';
import { MAX_MEMBERS, money, type DealView, type PreferencesView, type TrainingId } from '@fc/shared';
import { connection, type ConnState } from './connection';
import { PixelAvatar } from './PixelAvatar';
import { BallotPaper, Eleven, Minutes, ROLE_SHORT, Report, Seats, mmss, roleHolder } from './parts';

const PitchView = lazy(() => import('./pitch/PitchView'));

/** Set once this browser has seen the secretary's handover in the lobby. */
let sawHandover = false;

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

function Deal({ deal }: { deal: DealView }) {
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
function OwnView({ prefs, online }: { prefs: PreferencesView; online: boolean }) {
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

/** The meeting: your desk, the shared table, and the decisions the board can take. */
export function MeetingView({ state }: { state: ConnState }) {
  const room = state.room!;
  const match = state.match!;
  const you = state.you!;
  const online = state.status === 'online';
  const me = room.members.find((m) => m.id === you.memberId);
  const after = room.phase === 'aftermath';
  const day = room.phase === 'clubday';
  const monday = room.phase === 'monday';
  const nameOf = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const onTable = new Set(room.table.map((t) => t.card.id));
  const myRoles = room.roles.filter((r) => me?.roles.includes(r.id));
  const urgent = room.clockSecondsLeft !== null && room.clockSecondsLeft <= 60;
  // Someone who walked in after the meeting opened has not read the handover: show it to them.
  const [latecomer] = useState(() => !sawHandover);

  return (
    <div className="meeting">
      <div className={`meeting-clock${urgent ? ' urgent' : ''}`} data-testid="meeting-clock">
        <span className="eyebrow">{monday ? 'Monday' : day ? 'Thursday' : after ? 'After the deadline' : 'Before the deadline'}</span>
        {!monday && <strong>{mmss(room.clockSecondsLeft ?? 0)}</strong>}
        <span>
          {monday
            ? 'An offer has come in for one of ours. It needs an answer today, and either answer ends the week.'
            : day
            ? `until the team sheet for ${room.opponentName} goes in as it stands. One place and one training focus are worth arguing about.`
            : after
              ? 'until the meeting ends and the eleven is set.'
              : 'until the offer for the captain and the firm deal both lapse. The clock stops if everyone leaves the room.'}
        </span>
      </div>

      <div className="meeting-grid">
        <section className="col">
          <h3 className="plate">On the table</h3>
          <p className="muted small">Everyone sees this.</p>

          {room.tv && (
            <div className="tv small">
              <div className="led">
                <div className="led-team">
                  <span className="live on">
                    <i /> Clip
                  </span>
                  <span className="led-name">{room.tv.title}</span>
                </div>
                <div className="led-team right">shown by {nameOf(room.tv.byId)}</div>
              </div>
              <div className="screen">
                <Suspense fallback={<div className="pitch-loading">Tuning the TV…</div>}>
                  <PitchView info={match} />
                </Suspense>
              </div>
            </div>
          )}

          {(!day || monday) && (
            <div className="deals">
              {room.deals.map((d) => (
                <Deal key={d.id} deal={d} />
              ))}
            </div>
          )}

          <div className="finance" data-testid="finance">
            {(day || monday) && room.meta.results.map((r) => <span key={r}>{r}</span>)}
            <span>
              Transfer funds <b>{money(room.finance.cashK)}</b>
            </span>
            <span>
              Wages <b>{money(room.finance.wageBillK)}</b> of {money(room.finance.wageBudgetK)} a week
            </span>
            {day && (
              <span>
                Training <b>{room.training ?? 'no focus chosen'}</b>
              </span>
            )}
          </div>

          {room.promises.map((p) => (
            <article key={p.terms} className={`promise-card ${p.status}`} data-testid="promise">
              <p className="report-dept">A promise {p.status === 'due' ? 'coming due' : p.status}</p>
              <h4>{p.terms}</h4>
              <p>{p.detail}</p>
            </article>
          ))}

          {day && room.physio.length > 0 && (
            <article className="report physio" data-testid="physio">
              <p className="report-dept">The physio</p>
              <h4>Legs after Tuesday</h4>
              <ul>
                {room.physio.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          )}

          {room.table.length === 0 ? (
            <p className="empty-table">
              No reports here yet. Nobody else can see what is on your desk until you put it on the table or say it out
              loud.
            </p>
          ) : (
            room.table.map((t) => (
              <Report
                key={t.card.id}
                card={t.card}
                from={nameOf(t.sharedById)}
                footer={
                  t.card.clipId ? (
                    <button className="btn small" disabled={!online || !!room.tv} onClick={() => connection.send({ type: 'play_clip', clipId: t.card.clipId! })}>
                      Play the clip
                    </button>
                  ) : undefined
                }
              />
            ))
          )}
        </section>

        <section className="col">
          {day && room.preferences && <OwnView prefs={room.preferences} online={online} />}
          {monday ? (
            <p className="intro">Each of you has one item. One of you has spoken to the player. Say what you know, then vote.</p>
          ) : day ? (
            <p className="intro">
              Each of you has one item. Lodge your own view, then say your first sentence out loud and decide: does
              anyone want to change a centre-back, and what do we train?
            </p>
          ) : (
            <details className="intro" open={latecomer} data-testid="intro">
              <summary>What is this meeting about?</summary>
              {room.handover.map((p) => (
                <p key={p}>{p}</p>
              ))}
              <p>
                Each report starts with the one sentence worth saying out loud. Tell the others, then put a proposal to
                a vote in the panel on the right.
              </p>
            </details>
          )}
          <h3 className="plate">Your desk</h3>
          <p className="muted small">Only you see these.</p>
          {!day &&
            !monday &&
            myRoles.map((r) => (
              <p key={r.id} className="desk-q">
                <b>{ROLE_SHORT[r.id]}:</b> {r.question}
              </p>
            ))}
          {room.desk.map((card) => (
            <Report
              key={card.id}
              card={card}
              footer={
                <>
                  <button className="btn small" disabled={!online || onTable.has(card.id)} onClick={() => connection.send({ type: 'share', evidenceId: card.id })}>
                    {onTable.has(card.id) ? 'On the table' : 'Put on the table'}
                  </button>
                  {card.clipId && (
                    <button className="btn small" disabled={!online || !!room.tv} onClick={() => connection.send({ type: 'play_clip', clipId: card.clipId! })}>
                      Play the clip for everyone
                    </button>
                  )}
                </>
              }
            />
          ))}
        </section>

        <aside className="side">
          <Seats members={room.members} youId={you.memberId} ballot={room.ballot} />

          <section className="panel">
            <h3 className="plate">Put to a vote</h3>
            {room.proposals.map((p) => (
              <div key={p.actionId} className="proposal">
                <button
                  className={`btn wide${p.actionId === 'meeting.close' || p.actionId === 'day.close' || p.actionId.startsWith('train:') ? '' : ' primary'}`}
                  disabled={!online || !p.available}
                  title={p.terms}
                  onClick={() => connection.send({ type: 'propose', actionId: p.actionId })}
                >
                  {p.label}
                </button>
                {!p.available && <p className="muted small">{p.reason}</p>}
              </div>
            ))}
            <p className="muted small">
              {monday
                ? 'Either vote ends the week. Hover a button for its exact terms.'
                : day
                  ? 'Hover a button for its exact terms. Changing nothing is allowed.'
                  : 'Selling and signing are separate votes. Doing nothing is allowed.'}
            </p>
          </section>

          {room.ballot && <BallotPaper ballot={room.ballot} members={room.members} />}
          {!room.ballot && room.lastBallot && <BallotPaper ballot={room.lastBallot} members={room.members} />}
          {state.notice && (
            <p className="alert" role="alert">
              {state.notice.text}
            </p>
          )}

          <Eleven lineup={room.lineup} bench={room.bench} title={monday ? 'Saturday\'s defence' : day ? `Defence for ${room.opponentName}` : 'Defence if we played now'} />
          <Minutes log={room.log} />
        </aside>
      </div>
    </div>
  );
}
