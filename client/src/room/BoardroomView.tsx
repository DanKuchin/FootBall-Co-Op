import { Suspense, lazy, useState } from 'react';
import { money, type EvidenceCard, type RoleId, type StationId } from '@fc/shared';
import { connection, type ConnState } from '../connection';
import { rich, useT } from '../i18n';
import { Deal, OwnView, hasSeenHandover } from '../MeetingView';
import { BallotPaper, Eleven, Minutes, Report, Seats, Standing, Sway, mmss } from '../parts';
import { BoardroomCanvas, walkTo } from './BoardroomCanvas';
import { VoiceBar, useVoice } from './VoiceBar';

const PitchView = lazy(() => import('../pitch/PitchView'));
const ROLES: RoleId[] = ['recruitment', 'tactics', 'development', 'analysis'];
const isRole = (s: StationId | null): s is RoleId => !!s && (ROLES as string[]).includes(s);

/** The boardroom on your feet: walk to a desk to read, to the TV to watch, to the table to decide. */
export function BoardroomView({ state }: { state: ConnState }) {
  const { t, lang } = useT();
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
  const nameOf = (id: string) => room.members.find((m) => m.id === id)?.name ?? t.boardroom.someone;
  const holderOf = (r: RoleId) => room.members.find((m) => m.roles.includes(r));
  const onTable = new Set(room.table.map((entry) => entry.card.id));
  const urgent = room.clockSecondsLeft !== null && room.clockSecondsLeft <= 60;
  const [latecomer] = useState(() => !hasSeenHandover());

  // What the name plates say: where your own reports are, and who is standing where.
  const marks: Partial<Record<StationId, string>> = {};
  for (const r of ROLES) {
    const holder = holderOf(r);
    const n = room.desk.filter((c) => c.role === r).length;
    marks[r] = holder?.id === you.memberId ? (n ? t.boardroom.marks.yourReports(n) : t.boardroom.marks.yours) : holder ? holder.name : undefined;
  }
  if (room.tv) marks.tv = t.boardroom.marks.clipOn;
  if (room.table.length) marks.table = t.boardroom.marks.reports(room.table.length);

  const share = (card: EvidenceCard) => (
    <button className="btn small" data-testid={`put-on-table-${card.id}`} disabled={!online || onTable.has(card.id)} onClick={() => connection.send({ type: 'share', evidenceId: card.id })}>
      {onTable.has(card.id) ? t.boardroom.onTable : t.boardroom.putOnTable}
    </button>
  );
  const clipNote = (card: EvidenceCard) => (card.clipId ? <span className="muted small">{t.boardroom.clipAtTv}</span> : null);
  const go = (station: StationId, text: string) => (
    <button className="btn small" data-testid={`walk-${station}`} onClick={() => walkTo(station, you.memberId)}>
      {text}
    </button>
  );

  const proposals = (
    <section className="station-block">
      <h4 className="eyebrow">{t.boardroom.putToVote}</h4>
      {room.proposals.map((p) => (
        <div key={p.actionId} className="proposal">
          <button
            className={`btn wide${p.actionId === 'meeting.close' || p.actionId === 'day.close' || p.actionId.startsWith('train:') ? '' : ' primary'}`}
            data-testid={`propose-${p.actionId}`}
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
  for (const r of room.replays) clips.push({ id: r.clipId, label: t.boardroom.clipMoment(r.clock, r.text) });
  for (const c of [...room.table.map((entry) => entry.card), ...room.desk]) if (c.clipId && !clips.some((x) => x.id === c.clipId)) clips.push({ id: c.clipId, label: c.title });

  let panel: React.ReactNode;
  if (at === 'table') {
    panel = (
      <>
        <h3 className="plate">{t.stations.table}</h3>
        {monday ? (
          <p className="intro">{t.boardroom.mondayIntro}</p>
        ) : day ? (
          <p className="intro">{t.boardroom.dayIntro(room.opponentName)}</p>
        ) : (
          <details className="intro" open={latecomer} data-testid="intro">
            <summary>{t.boardroom.whatAbout}</summary>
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
          <span>{rich(t.boardroom.funds, { amount: <b>{money(room.finance.cashK, lang)}</b> })}</span>
          <span>{rich(t.boardroom.wages, { bill: <b>{money(room.finance.wageBillK, lang)}</b>, budget: money(room.finance.wageBudgetK, lang) })}</span>
          {day && <span>{rich(t.boardroom.training, { focus: <b>{room.training ?? t.boardroom.trainingNone}</b> })}</span>}
        </div>
        {room.promises.map((p) => (
          <article key={p.terms} className={`promise-card ${p.status}`} data-testid="promise">
            <p className="report-dept">{t.promise[p.status]}</p>
            <h4>{p.terms}</h4>
            {p.status !== 'due' && <p>{p.detail}</p>}
          </article>
        ))}
        {day && room.physio.length > 0 && (
          <article className="report physio" data-testid="physio">
            <p className="report-dept">{t.boardroom.physio}</p>
            <ul>
              {room.physio.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        )}
        {room.table.length === 0 ? (
          <p className="empty-table">{t.boardroom.nothingOnTable}</p>
        ) : (
          room.table.map((entry) => <Report key={entry.card.id} card={entry.card} from={nameOf(entry.sharedById)} footer={clipNote(entry.card) ?? undefined} />)
        )}
        {proposals}
        <Eleven lineup={room.lineup} bench={room.bench} title={monday ? t.boardroom.defenceSaturday : day ? t.boardroom.defenceFor(room.opponentName) : t.boardroom.defenceTonight} />
      </>
    );
  } else if (at === 'tv') {
    panel = (
      <>
        <h3 className="plate">{t.stations.tv}</h3>
        {room.tv ? (
          <div className="tv small">
            <div className="led">
              <div className="led-team">
                <span className="live on">
                  <i /> {t.boardroom.clip}
                </span>
                <span className="led-name">{room.tv.title}</span>
              </div>
              <div className="led-team right">{t.boardroom.shownBy(nameOf(room.tv.byId))}</div>
            </div>
            <div className="screen">
              <Suspense fallback={<div className="pitch-loading">{t.boardroom.tuning}</div>}>
                <PitchView info={match} />
              </Suspense>
            </div>
          </div>
        ) : (
          <p className="muted small">{t.boardroom.everyoneWatches}</p>
        )}
        <section className="station-block">
          <h4 className="eyebrow">{t.boardroom.putClipOn}</h4>
          {clips.length === 0 && <p className="muted small">{t.boardroom.noClips}</p>}
          {clips.map((c, n) => (
            <button key={c.id} className="btn wide clip-btn" data-testid={`clip-${n}`} disabled={!online || !!room.tv} onClick={() => connection.send({ type: 'play_clip', clipId: c.id })}>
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
        <h3 className="plate">{t.stations[at]}</h3>
        <p className="muted small">
          {t.roles[at]} · {mine ? t.boardroom.deskYours : holder ? holder.name : t.boardroom.deskNobody}
        </p>
        {mine && !day && !monday && question && <p className="desk-q">{question}</p>}
        {!mine && cards.length > 0 && (
          <p className="intro" data-testid="being-shown">
            {t.boardroom.showingYou(holder?.name ?? t.boardroom.someone)}
          </p>
        )}
        {!mine && cards.length === 0 && (
          <p className="empty-table" data-testid="not-yours">
            {holder ? t.boardroom.notYours(holder.name) : t.boardroom.nobodyRuns}
          </p>
        )}
        {mine && cards.length === 0 && <p className="empty-table">{t.boardroom.nothingNew}</p>}
        {cards.filter((c) => !c.more).map(reportOf)}
        {cards.some((c) => c.more) && (
          <details className="more-reports" data-testid="more-reports">
            <summary>{t.boardroom.more(cards.filter((c) => c.more).length)}</summary>
            {cards.filter((c) => c.more).map(reportOf)}
          </details>
        )}
      </>
    );
  } else {
    panel = (
      <>
        <h3 className="plate">{t.boardroom.onYourFeet}</h3>
        <p className="intro">{t.boardroom.clickPlate}</p>
      </>
    );
  }

  const clock = t.boardroom.clock[monday ? 'monday' : day ? 'clubday' : after ? 'aftermath' : 'meeting'];
  return (
    <div className="meeting">
      <div className={`meeting-clock${urgent ? ' urgent' : ''}`} data-testid="meeting-clock">
        <span className="eyebrow">{clock.title}</span>
        {!monday && <strong>{mmss(room.clockSecondsLeft ?? 0)}</strong>}
        <span>{clock.to}</span>
      </div>

      <div className="room-grid">
        <section className="room-stage">
          <BoardroomCanvas room={room} youId={you.memberId} speaking={v.speaking} marks={marks} />
          <p className="room-hint" data-testid="where">
            {t.boardroom.youAre[at ?? 'walking']}
            {room.tv && at !== 'tv' && (
              <>
                {' '}
                {t.boardroom.clipOnTv(nameOf(room.tv.byId))} {go('tv', t.boardroom.walkToTv)}
              </>
            )}
            {room.ballot && at !== 'table' && at !== 'tv' && <> {t.boardroom.voteFromHere}</>}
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
                {me?.ready ? t.boardroom.readyUndo : t.boardroom.ready(room.gate.label)}
              </button>
              <p className="muted small" data-testid="ready-who">
                {(() => {
                  const here = room.members.filter((m) => m.connected);
                  const waiting = here.filter((m) => !m.ready).map((m) => (m.id === you.memberId ? t.boardroom.waitingYou : m.name));
                  return waiting.length === here.length ? t.boardroom.movesOn : t.boardroom.waitingFor(waiting);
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
