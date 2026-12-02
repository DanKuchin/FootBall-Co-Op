import { Suspense, lazy, useState } from 'react';
import { BOARDROOM, money, type EvidenceCard, type RoleId, type RoomView, type StationId } from '@fc/shared';
import { connection, type ConnState } from '../connection';
import { Deal, OwnView, hasSeenHandover } from '../MeetingView';
import { BallotPaper, Eleven, Minutes, ROLE_SHORT, Report, Seats, Standing, Sway, mmss } from '../parts';
import { BoardroomCanvas, walkTo } from './BoardroomCanvas';
import { VoiceBar, useVoice } from './VoiceBar';

const PitchView = lazy(() => import('../pitch/PitchView'));
const ROLES: RoleId[] = ['recruitment', 'tactics', 'development', 'analysis'];
const isRole = (s: StationId | null): s is RoleId => !!s && (ROLES as string[]).includes(s);

const WHERE: Record<StationId, string> = { table: 'at the table', tv: 'at the TV', recruitment: 'at the recruitment desk', tactics: 'at the tactics board', development: 'at the academy board', analysis: "at the analyst's desk" };

/** The boardroom on your feet: walk to a desk to read, to the TV to watch, to the table to decide. */
export function BoardroomView({ state }: { state: ConnState }) {
  const room = state.room!;
  const match = state.match!;
  const you = state.you!;
  const online = state.status === 'online';
  const v = useVoice();
  const me = room.members.find((m) => m.id === you.memberId);
  const at = me?.at ?? null;
  const after = room.phase === 'aftermath';
  const day = room.phase === 'clubday';
  const monday = room.phase === 'monday';
  const nameOf = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const holderOf = (r: RoleId) => room.members.find((m) => m.roles.includes(r));
  const onTable = new Set(room.table.map((t) => t.card.id));
  const urgent = room.clockSecondsLeft !== null && room.clockSecondsLeft <= 60;
  const [latecomer] = useState(() => !hasSeenHandover());

  // What the name plates say: where your own reports are, and who is standing where.
  const marks: Partial<Record<StationId, string>> = {};
  for (const r of ROLES) {
    const holder = holderOf(r);
    const n = room.desk.filter((c) => c.role === r).length;
    marks[r] = holder?.id === you.memberId ? (n ? `your ${n} report${n === 1 ? '' : 's'}` : 'yours') : holder ? holder.name : undefined;
  }
  if (room.tv) marks.tv = 'a clip is on';
  if (room.table.length) marks.table = `${room.table.length} report${room.table.length === 1 ? '' : 's'}`;

  const share = (card: EvidenceCard) => (
    <button className="btn small" disabled={!online || onTable.has(card.id)} onClick={() => connection.send({ type: 'share', evidenceId: card.id })}>
      {onTable.has(card.id) ? 'On the table' : 'Put on the table'}
    </button>
  );
  const clipNote = (card: EvidenceCard) => (card.clipId ? <span className="muted small">Clip at the TV.</span> : null);
  const go = (station: StationId, text: string) => (
    <button className="btn small" onClick={() => walkTo(station, you.memberId)}>
      {text}
    </button>
  );

  const proposals = (
    <section className="station-block">
      <h4 className="eyebrow">Put to a vote</h4>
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
          <Sway sway={p.sway} />
          {!p.available && <p className="muted small">{p.reason}</p>}
        </div>
      ))}
    </section>
  );

  // Clips anyone standing here may put on: from reports on the table, from your own desk, and from the last match.
  const clips: Array<{ id: string; label: string }> = [];
  // A moment from the match is listed by what happened in it, even when a report also points at it.
  for (const r of room.replays) clips.push({ id: r.clipId, label: `${r.clock} ${r.text}` });
  for (const c of [...room.table.map((t) => t.card), ...room.desk]) if (c.clipId && !clips.some((x) => x.id === c.clipId)) clips.push({ id: c.clipId, label: c.title });

  let panel: React.ReactNode;
  if (at === 'table') {
    panel = (
      <>
        <h3 className="plate">The meeting table</h3>
        {monday ? (
          <p className="intro">Loan him, or keep him?</p>
        ) : day ? (
          <p className="intro">Pick the centre-backs and the training for {room.opponentName}.</p>
        ) : (
          <details className="intro" open={latecomer} data-testid="intro">
            <summary>What is this about?</summary>
            {room.handover.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </details>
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
            Funds <b>{money(room.finance.cashK)}</b>
          </span>
          <span>
            Wages <b>{money(room.finance.wageBillK)}</b> / {money(room.finance.wageBudgetK)}
          </span>
          {day && (
            <span>
              Training <b>{room.training ?? 'none'}</b>
            </span>
          )}
        </div>
        {room.promises.map((p) => (
          <article key={p.terms} className={`promise-card ${p.status}`} data-testid="promise">
            <p className="report-dept">Promise {p.status === 'due' ? 'due' : p.status}</p>
            <h4>{p.terms}</h4>
            {p.status !== 'due' && <p>{p.detail}</p>}
          </article>
        ))}
        {day && room.physio.length > 0 && (
          <article className="report physio" data-testid="physio">
            <p className="report-dept">The physio</p>
            <ul>
              {room.physio.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        )}
        {room.table.length === 0 ? (
          <p className="empty-table">Nothing on the table yet.</p>
        ) : (
          room.table.map((t) => <Report key={t.card.id} card={t.card} from={nameOf(t.sharedById)} footer={clipNote(t.card) ?? undefined} />)
        )}
        {proposals}
        <Eleven lineup={room.lineup} bench={room.bench} title={monday ? "Saturday's defence" : day ? `Defence for ${room.opponentName}` : 'Defence tonight'} />
      </>
    );
  } else if (at === 'tv') {
    panel = (
      <>
        <h3 className="plate">The TV</h3>
        {room.tv ? (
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
        ) : (
          <p className="muted small">Everyone standing here watches.</p>
        )}
        <section className="station-block">
          <h4 className="eyebrow">Put a clip on</h4>
          {clips.length === 0 && <p className="muted small">No clips yet.</p>}
          {clips.map((c) => (
            <button key={c.id} className="btn wide clip-btn" disabled={!online || !!room.tv} onClick={() => connection.send({ type: 'play_clip', clipId: c.id })}>
              {c.label}
            </button>
          ))}
        </section>
        {proposals}
      </>
    );
  } else if (isRole(at)) {
    const holder = holderOf(at);
    const mine = holder?.id === you.memberId;
    const cards = mine ? room.desk.filter((c) => c.role === at) : room.visiting;
    const question = room.roles.find((r) => r.id === at)?.question;
    const reportOf = (card: EvidenceCard) => (
      <Report
        key={card.id}
        card={card}
        footer={
          mine ? (
            <>
              {share(card)}
              {clipNote(card)}
            </>
          ) : undefined
        }
      />
    );
    panel = (
      <>
        <h3 className="plate">{BOARDROOM.stations[at].label}</h3>
        <p className="muted small">
          {ROLE_SHORT[at]} · {mine ? 'yours' : holder ? holder.name : 'nobody'}
        </p>
        {mine && !day && !monday && question && <p className="desk-q">{question}</p>}
        {!mine && cards.length > 0 && (
          <p className="intro" data-testid="being-shown">
            {holder?.name} is showing you these.
          </p>
        )}
        {!mine && cards.length === 0 && (
          <p className="empty-table" data-testid="not-yours">
            {holder ? `${holder.name}'s. Readable when ${holder.name} is here with you.` : 'Nobody runs this.'}
          </p>
        )}
        {mine && cards.length === 0 && <p className="empty-table">Nothing new.</p>}
        {cards.filter((c) => !c.more).map(reportOf)}
        {cards.some((c) => c.more) && (
          <details className="more-reports" data-testid="more-reports">
            <summary>More ({cards.filter((c) => c.more).length})</summary>
            {cards.filter((c) => c.more).map(reportOf)}
          </details>
        )}
      </>
    );
  } else {
    panel = (
      <>
        <h3 className="plate">On your feet</h3>
        <p className="intro">Click a name plate to walk there.</p>
      </>
    );
  }

  return (
    <div className="meeting">
      <div className={`meeting-clock${urgent ? ' urgent' : ''}`} data-testid="meeting-clock">
        <span className="eyebrow">{monday ? 'Monday' : day ? 'Thursday' : after ? 'After the deadline' : 'Before the deadline'}</span>
        {!monday && <strong>{mmss(room.clockSecondsLeft ?? 0)}</strong>}
        <span>{monday ? 'an offer to answer' : day ? 'to the team sheet' : after ? 'to kick-off' : 'to the deadline'}</span>
      </div>

      <div className="room-grid">
        <section className="room-stage">
          <BoardroomCanvas room={room} youId={you.memberId} speaking={v.speaking} marks={marks} />
          <p className="room-hint" data-testid="where">
            You are {at ? WHERE[at] : 'walking'}.
            {room.tv && at !== 'tv' && (
              <>
                {' '}
                {nameOf(room.tv.byId)} has a clip on the TV. {go('tv', 'Walk to the TV')}
              </>
            )}
            {room.ballot && at !== 'table' && at !== 'tv' && <> Vote from here.</>}
          </p>
          <VoiceBar room={room} youId={you.memberId} />
        </section>

        <section className="col station" data-testid={`station-${at ?? 'none'}`}>
          {panel}
        </section>

        <aside className="side">
          <Seats members={room.members} youId={you.memberId} ballot={room.ballot} where />
          <Standing standing={room.standing} compact />
          {room.gate && (
            <section className="panel ready-gate" data-testid="gate">
              <p className="small">{room.gate.note}</p>
              <button className={`btn wide${me?.ready ? '' : ' primary'}`} data-testid="ready" disabled={!online} onClick={() => connection.send({ type: 'ready', ready: !me?.ready })}>
                {me?.ready ? 'Ready ✓ (undo)' : `Ready: ${room.gate.label.toLowerCase()}`}
              </button>
              <p className="muted small" data-testid="ready-who">
                {(() => {
                  const here = room.members.filter((m) => m.connected);
                  const waiting = here.filter((m) => !m.ready).map((m) => (m.id === you.memberId ? 'you' : m.name));
                  return waiting.length === here.length ? 'Moves on when everyone is ready.' : `Waiting for ${waiting.join(' and ')}.`;
                })()}
              </p>
            </section>
          )}
          {day && room.preferences && <OwnView prefs={room.preferences} online={online} />}
          {room.ballot && <BallotPaper ballot={room.ballot} members={room.members} />}
          {!room.ballot && room.lastBallot && <BallotPaper ballot={room.lastBallot} members={room.members} />}
          {state.notice && (
            <p className="alert" role="alert">
              {state.notice.text}
            </p>
          )}
          <Minutes log={room.log} />
        </aside>
      </div>
    </div>
  );
}
