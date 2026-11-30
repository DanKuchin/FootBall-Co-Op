import { Suspense, lazy, useEffect, useReducer, useState } from 'react';
import { BOARDROOM, money, type EvidenceCard, type RoleId, type RoomView, type StationId } from '@fc/shared';
import { connection, type ConnState } from '../connection';
import { Deal, OwnView, hasSeenHandover } from '../MeetingView';
import { BallotPaper, Eleven, Minutes, ROLE_SHORT, Report, Seats, mmss } from '../parts';
import { voice } from '../voice';
import { BoardroomCanvas, walkTo } from './BoardroomCanvas';

const PitchView = lazy(() => import('../pitch/PitchView'));
const ROLES: RoleId[] = ['recruitment', 'tactics', 'development', 'analysis'];
const isRole = (s: StationId | null): s is RoleId => !!s && (ROLES as string[]).includes(s);

/** Re-render when the voice module changes (status, who is speaking). */
export function useVoice() {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => voice.subscribe(bump), []);
  return voice;
}

/** Microphone, who can hear you, and the bell. */
export function VoiceBar({ room, youId, bell = true }: { room: RoomView; youId: string; bell?: boolean }) {
  const v = useVoice();
  const joined = v.status === 'on' || v.status === 'muted';
  const heard = v.heardBy();
  const others = room.members.filter((m) => m.id !== youId && m.connected && m.mic !== 'off').length;
  // M mutes and unmutes, wherever you are looking.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key.toLowerCase() !== 'm' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      voice.toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <section className={`panel voicebar ${v.status}`} data-testid="voice">
      <h3 className="plate">Voice</h3>
      {!joined ? (
        <>
          <button className="btn wide primary" data-testid="voice-join" disabled={v.status === 'asking'} onClick={() => void voice.join()}>
            {v.status === 'asking' ? 'Waiting for your microphone…' : 'Join voice'}
          </button>
          <p className="muted small">
            {v.status === 'denied'
              ? 'The browser refused the microphone. Allow it for this site and try again.'
              : v.status === 'unavailable'
                ? 'This browser cannot do voice here (it needs a secure page and a microphone).'
                : 'Your browser will ask for the microphone. Sound goes straight between your browsers, not through the game server.'}
          </p>
        </>
      ) : (
        <>
          <div className="voice-row">
            <button className={`btn mic-btn ${v.status}`} data-testid="voice-mute" aria-pressed={v.status === 'muted'} onClick={() => voice.toggleMute()}>
              <i className={`mic ${v.status === 'on' ? 'on' : 'muted'}`} />
              {v.status === 'on' ? 'Mic on' : 'Muted'}
            </button>
            <span className={`meter${v.speaking.has(youId) ? ' live' : ''}`} title="Lights up when your microphone picks you up" />
            <button className="link" onClick={() => voice.leave()}>
              Leave voice
            </button>
          </div>
          <p className="voice-who" data-testid="voice-who">
            {v.status === 'muted'
              ? 'You are muted: nobody hears you. Press M to speak.'
              : room.voice.mode === 'all'
                ? room.voice.why
                : !others
                  ? 'Nobody else has joined voice yet.'
                  : heard.length
                    ? `Heard by ${heard.join(' and ')}. Anyone further away cannot hear you.`
                    : 'Nobody is close enough to hear you. Walk over, or ring the bell.'}
          </p>
        </>
      )}
      {bell && (
        <button className="btn wide bell-btn" data-testid="bell" disabled={!!room.voice.bell} onClick={() => connection.send({ type: 'bell' })}>
          {room.voice.bell ? `The bell is ringing · ${room.voice.bell.secondsLeft}s` : 'Ring the bell: everyone hears everyone'}
        </button>
      )}
    </section>
  );
}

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
  const clipNote = (card: EvidenceCard) => (card.clipId ? <span className="muted small">Has a clip: play it at the TV.</span> : null);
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
          {!p.available && <p className="muted small">{p.reason}</p>}
        </div>
      ))}
      <p className="muted small">
        {monday ? 'Either vote ends the week.' : day ? 'Changing nothing is allowed.' : 'Selling and signing are separate votes. Doing nothing is allowed.'} Hover a button for its exact terms. Everyone
        hears a vote, wherever they are standing.
      </p>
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
        <p className="muted small">Everyone who sits here sees this. Decisions are proposed here.</p>
        {monday ? (
          <p className="intro">Each of you has one item. One of you has spoken to the player. Say what you know, then vote.</p>
        ) : day ? (
          <p className="intro">Each department has one item at its own station. Read yours, look at Tuesday again on the TV, then decide here: does anyone want to change a centre-back, and what do we train?</p>
        ) : (
          <details className="intro" open={latecomer} data-testid="intro">
            <summary>What is this meeting about?</summary>
            {room.handover.map((p) => (
              <p key={p}>{p}</p>
            ))}
            <p>Your reports are at your own stations around the room. Read them there, tell the others, then come back here to put a proposal to a vote.</p>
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
          <p className="empty-table">No reports here yet. Nobody else can see what is at your station until you put it on the table, show it to them there, or say it out loud.</p>
        ) : (
          room.table.map((t) => <Report key={t.card.id} card={t.card} from={nameOf(t.sharedById)} footer={clipNote(t.card) ?? undefined} />)
        )}
        {proposals}
        <Eleven lineup={room.lineup} bench={room.bench} title={monday ? "Saturday's defence" : day ? `Defence for ${room.opponentName}` : 'Defence if we played now'} />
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
          <p className="muted small">Whoever stands here can put a clip on. Everyone standing here watches it; anyone else sees the screen come on and can walk over.</p>
        )}
        <section className="station-block">
          <h4 className="eyebrow">Put a clip on</h4>
          {clips.length === 0 && <p className="muted small">Nothing to show yet. A report with a clip can be played here by whoever holds it, or by anyone once it is on the table.</p>}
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
    panel = (
      <>
        <h3 className="plate">{BOARDROOM.stations[at].label}</h3>
        <p className="muted small">
          {ROLE_SHORT[at]} · {mine ? 'yours. Only you see these, unless you show someone standing here with you.' : holder ? `run by ${holder.name}` : 'nobody runs this yet'}
        </p>
        {mine && !day && !monday && question && (
          <p className="desk-q">
            <b>{ROLE_SHORT[at]}:</b> {question}
          </p>
        )}
        {!mine && cards.length > 0 && (
          <p className="intro" data-testid="being-shown">
            {holder?.name} is here with you and is showing you these.
          </p>
        )}
        {!mine && cards.length === 0 && (
          <p className="empty-table" data-testid="not-yours">
            {holder ? `These are ${holder.name}'s reports. You can read them when ${holder.name} is standing here with you, or once they are on the table.` : 'Nobody runs this department.'}
          </p>
        )}
        {mine && cards.length === 0 && <p className="empty-table">Nothing new here today.</p>}
        {cards.map((card) => (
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
        ))}
      </>
    );
  } else {
    panel = (
      <>
        <h3 className="plate">On your feet</h3>
        <p className="intro">Walk to a station to use it: click the floor or a name plate, or use the arrow keys.</p>
        <ul className="where-list">
          <li>Your reports are at your own stations{room.desk.length ? ` (${[...new Set(room.desk.map((c) => BOARDROOM.stations[c.role].label.toLowerCase()))].join(', ')})` : ''}.</li>
          <li>Clips play at the TV.</li>
          <li>Proposals are made at the meeting table.</li>
        </ul>
      </>
    );
  }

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

      <div className="room-grid">
        <section className="room-stage">
          <BoardroomCanvas room={room} youId={you.memberId} speaking={v.speaking} marks={marks} />
          <p className="room-hint" data-testid="where">
            You are {at ? WHERE[at] : 'on your feet, between stations'}.
            {room.tv && at !== 'tv' && (
              <>
                {' '}
                {nameOf(room.tv.byId)} has a clip on the TV. {go('tv', 'Walk to the TV')}
              </>
            )}
            {room.ballot && at !== 'table' && at !== 'tv' && <> A vote is open: you can vote from here.</>}
          </p>
          <VoiceBar room={room} youId={you.memberId} />
        </section>

        <section className="col station" data-testid={`station-${at ?? 'none'}`}>
          {panel}
        </section>

        <aside className="side">
          <Seats members={room.members} youId={you.memberId} ballot={room.ballot} where />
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
