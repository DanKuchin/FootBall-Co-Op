import { Suspense, lazy, useState } from 'react';
import { MAX_MEMBERS, money, type DealView } from '@fc/shared';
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

/** The meeting: your desk, the shared table, and the decisions the board can take. */
export function MeetingView({ state }: { state: ConnState }) {
  const room = state.room!;
  const match = state.match!;
  const you = state.you!;
  const online = state.status === 'online';
  const me = room.members.find((m) => m.id === you.memberId);
  const after = room.phase === 'aftermath';
  const day = room.phase === 'clubday';
  const nameOf = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const onTable = new Set(room.table.map((t) => t.card.id));
  const myRoles = room.roles.filter((r) => me?.roles.includes(r.id));
  const urgent = room.clockSecondsLeft !== null && room.clockSecondsLeft <= 60;
  // Someone who walked in after the meeting opened has not read the handover: show it to them.
  const [latecomer] = useState(() => !sawHandover);

  return (
    <div className="meeting">
      <div className={`meeting-clock${urgent ? ' urgent' : ''}`} data-testid="meeting-clock">
        <span className="eyebrow">{day ? 'Thursday' : after ? 'After the deadline' : 'Before the deadline'}</span>
        <strong>{mmss(room.clockSecondsLeft ?? 0)}</strong>
        <span>
          {day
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

          {!day && (
            <div className="deals">
              {room.deals.map((d) => (
                <Deal key={d.id} deal={d} />
              ))}
            </div>
          )}

          <div className="finance" data-testid="finance">
            {day && room.lastResult && <span>{room.lastResult}</span>}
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
          {day ? (
            <p className="intro">
              Each of you has one item. Say its first sentence out loud, then decide: does anyone want to change a
              centre-back, and what do we train?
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
              {day ? 'Hover a button for its exact terms. Changing nothing is allowed.' : 'Selling and signing are separate votes. Doing nothing is allowed.'}
            </p>
          </section>

          {room.ballot && <BallotPaper ballot={room.ballot} members={room.members} />}
          {!room.ballot && room.lastBallot && <BallotPaper ballot={room.lastBallot} members={room.members} />}
          {state.notice && (
            <p className="alert" role="alert">
              {state.notice.text}
            </p>
          )}

          <Eleven lineup={room.lineup} bench={room.bench} title={day ? `Defence for ${room.opponentName}` : 'Defence if we played now'} />
          <Minutes log={room.log} />
        </aside>
      </div>
    </div>
  );
}
