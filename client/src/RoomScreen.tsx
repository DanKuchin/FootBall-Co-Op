import { Suspense, lazy, useEffect, useState } from 'react';
import { WATCH_MODES, formatClock, type WatchView } from '@fc/shared';
import { connection, type ConnState } from './connection';
import { keyLetter, rich, useT } from './i18n';
import { LobbyView } from './MeetingView';
import { BoardroomView } from './room/BoardroomView';
import { VoiceBar } from './room/VoiceBar';
import { sessionReport } from './report';
import { voice } from './voice';
import { LineDiagram } from './PixelAvatar';
import { BallotPaper, Eleven, Minutes, Seats, VoteBar, castVote , Standing } from './parts';
import { seatColor } from './seats';

const PitchView = lazy(() => import('./pitch/PitchView'));

function useNow(active: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

export function RoomScreen({ state }: { state: ConnState }) {
  const { t } = useT();
  const room = state.room!;
  const you = state.you!;
  const online = state.status === 'online';
  const ballot = room.ballot;
  const [copied, setCopied] = useState(false);
  /** null, 'copied', or the report's text when the clipboard would not take it. */
  const [report, setReport] = useState<string | null>(null);
  const now = useNow(!!ballot);

  useEffect(() => {
    if (!state.notice) return;
    const id = setTimeout(() => connection.dismissNotice(), 5000);
    return () => clearTimeout(id);
  }, [state.notice]);

  const canVote = !!ballot && online && ballot.eligible.includes(you.memberId) && !ballot.votes[you.memberId];

  // Voice follows the room: who is here, who has a microphone, and who hears whom.
  useEffect(() => voice.update(room, you.memberId), [room, you.memberId]);
  useEffect(() => () => voice.update(null, null), []);

  // Vote without taking your eyes off what you are reading or watching.
  useEffect(() => {
    if (!ballot || !canVote) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const key = keyLetter(e);
      if (key === 'y') castVote(ballot, 'yes');
      else if (key === 'n') castVote(ballot, 'no');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ballot, canVote]);

  const copyInvite = async () => {
    const link = `${location.origin}${location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt(t.room.invitePrompt, link);
    }
  };

  const copyReport = async () => {
    const text = sessionReport(connection.getState());
    try {
      await navigator.clipboard.writeText(text);
      setReport('copied');
      setTimeout(() => setReport(null), 1800);
    } catch {
      // No clipboard here: show it, to be selected and copied by hand.
      setReport(text);
    }
  };

  const meeting = room.phase === 'meeting' || room.phase === 'aftermath' || room.phase === 'clubday' || room.phase === 'monday';
  const voteBar = ballot ? (
    <VoteBar
      ballot={ballot}
      members={room.members}
      youId={you.memberId}
      canVote={canVote}
      remainingMs={ballot.expiresAtMs - (now + state.clockOffsetMs)}
      docked={meeting}
    />
  ) : null;

  return (
    <div className="room">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          {t.room.brand}
        </div>
        <div className="plaque">
          <span>{t.room.roomLabel}</span>
          <strong>{room.code}</strong>
        </div>
        <button className="btn small" onClick={copyInvite}>
          {copied ? t.room.inviteCopied : t.room.copyInvite}
        </button>
        <button className="btn small" data-testid="copy-report" title={t.room.copyReportTitle} onClick={copyReport}>
          {report === 'copied' ? t.room.reportCopied : t.room.copyReport}
        </button>
        <div className="phase" data-testid="phase">
          {room.phase === 'matchday' ? (room.fixture === 1 ? t.room.phase.matchdayTuesday : t.room.phase.matchdaySaturday) : t.room.phase[room.phase]}
        </div>
        <div className={`conn ${online ? 'ok' : 'bad'}`} role="status">
          <span className="lamp" />
          {online ? t.room.connected : t.room.reconnecting}
        </div>
        <button className="link" data-testid="leave" onClick={() => connection.leave()}>
          {t.room.leave}
        </button>
      </header>

      {report && report !== 'copied' && (
        <div className="report-box" data-testid="report-box">
          <p>{t.room.reportSelect}</p>
          <textarea readOnly value={report} rows={12} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn small" onClick={() => setReport(null)}>
            {t.room.close}
          </button>
        </div>
      )}
      {meeting && voteBar}
      {room.phase === 'lobby' && <LobbyView state={state} />}
      {meeting && <BoardroomView state={state} />}
      {(room.phase === 'matchday' || room.phase === 'review') && <MatchView state={state} voteBar={voteBar} />}
      {room.phase === 'done' && (
        <div className="week-done" data-testid="week">
          <section className="paper">
            {room.standing.verdict && (
              <div className="verdict" data-testid="verdict">
                <p className="paper-kicker">{t.room.verdict}</p>
                <h3>{room.standing.verdict.headline}</h3>
                <ul className="judges">
                  {room.standing.verdict.judges.map((j) => (
                    <li key={j.who} className={j.ok ? 'ok' : 'bad'}>
                      <b>{j.who}</b>
                      <span>{j.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="paper-kicker">{t.room.week}</p>
            <h3>{t.room.results(room.meta.results)}</h3>
            <ol className="week-lines">
              {room.week.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="paper-note" title={t.room.savedTitle(room.meta.scenario, room.meta.scenarioVersion, room.meta.saveVersion, room.meta.engine)}>
              {t.room.savedAs(room.code)}
            </p>
          </section>
          <aside className="side">
            <Seats members={room.members} youId={you.memberId} ballot={null} />
            <Standing standing={room.standing} compact />
            <Minutes log={room.log} />
          </aside>
        </div>
      )}
    </div>
  );
}

/** How to take the match: everyone picks, and the match is shown the way most picked. */
function WatchPicker({ watch, online, compact }: { watch: WatchView; online: boolean; compact?: boolean }) {
  const { t } = useT();
  return (
    <div className={`watch${compact ? ' compact' : ''}`} data-testid="watch">
      {!compact && <p className="eyebrow">{t.watch.question}</p>}
      <div className="watch-row">
        {WATCH_MODES.map((mode) => (
          <button
            key={mode}
            className={`btn small watch-btn${watch.mode === mode ? ' on' : ''}${watch.mine === mode ? ' mine' : ''}`}
            data-testid={`watch-${mode}`}
            aria-pressed={watch.mine === mode}
            disabled={!online}
            title={t.watch.modes[mode].tip}
            onClick={() => connection.send({ type: 'watch', mode })}
          >
            <b>{t.watch.modes[mode].name}</b>
            {!compact && <small>{t.watch.modes[mode].time}</small>}
            <span className="watch-picks">{compact ? (watch.picks[mode].length ? watch.picks[mode].length : '') : watch.picks[mode].length ? t.watch.picks(watch.picks[mode]) : t.watch.nobody}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Matchday: the TV, the live tactical vote, and the review that traces the result back to the board's decisions. */
function MatchView({ state, voteBar }: { state: ConnState; voteBar: React.ReactNode }) {
  const { t } = useT();
  const room = state.room!;
  const match = state.match!;
  const board = state.board!;
  const you = state.you!;
  const online = state.status === 'online';
  const me = room.members.find((m) => m.id === you.memberId);
  const onlineCount = room.members.filter((m) => m.connected).length;
  const plan = room.instruction.lineHeight;
  const adjusting = board.phase === 'live' && board.lineHeight === plan && board.adoptedCount < 11;
  const blocked = onlineCount >= 2 ? (room.proposals.find((p) => !p.available)?.reason ?? '') : '';
  const review = room.review;
  const changed = room.lineup.filter((s) => s.note);

  return (
    <div className="layout">
      <section className="stage">
        <div className="tv">
          <div className="led" aria-live="off">
            <div className="led-team">
              <span className="swatch" style={{ background: match.home.kit.shirt }} />
              <span className="led-name">{match.home.name}</span>
              <span className="us">{t.match.us}</span>
            </div>
            <div className="led-score" data-testid="score">
              {t.match.score(board.score[0], board.score[1])}
            </div>
            <div className="led-team right">
              <span className="led-name">{match.away.name}</span>
              <span className="swatch" style={{ background: match.away.kit.shirt }} />
            </div>
            <div className={`led-clock phase-${board.phase}`} data-testid="clock">
              {formatClock(board.clockSec)}
            </div>
          </div>

          <div className={`screen${review && !room.tv ? ' reviewing' : ''}`}>
            <Suspense fallback={<div className="pitch-loading">{t.match.tuning}</div>}>
              <PitchView info={match} />
            </Suspense>
            {voteBar}

            {room.phase === 'matchday' && board.phase === 'pre' && (
              <div className="pitch-overlay">
                <p className="eyebrow">
                  {match.endClockSec >= 90 * 60
                    ? match.startClockSec <= 45 * 60
                      ? t.match.halfTime
                      : t.match.toFullTime(formatClock(board.clockSec))
                    : t.match.shortSpell(formatClock(board.clockSec))}
                </p>
                <h2>{t.match.scoreline(match.home.name, board.score[0], board.score[1], match.away.name)}</h2>
                <ul className="briefing">
                  <li>
                    {rich(t.match.attack, { team: <b style={{ color: '#ff8fa3' }}>{match.home.shortName}</b> })} {room.fixture === 1 ? t.match.theyPress : t.match.theySitDeep}
                  </li>
                  {changed.map((s) => (
                    <li key={s.name}>{rich(t.match.playerNote, { name: <b>{s.name}</b>, note: s.note })}</li>
                  ))}
                  {room.fixture === 2 && room.training && <li>{t.match.trained(room.training)}</li>}
                </ul>
                <WatchPicker watch={room.watch} online={online} />
                <button className="btn primary" data-testid="kick-off" disabled={!online} onClick={() => connection.send({ type: 'kick_off' })}>
                  {t.match.kickOff}
                </button>
              </div>
            )}

            {review && !room.tv && (
              <div className="pitch-overlay review" data-testid="review">
                <h2>{review.headline}</h2>
                <div className="review-cols">
                  <section>
                    <p className="eyebrow">{t.review.youDecided}</p>
                    <ol className="consequences">
                      {review.decided.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ol>
                  </section>
                  <section>
                    <p className="eyebrow">{t.review.whatHappened}</p>
                    <ul className="happened">
                      {review.happened.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                    {review.backs.length > 0 && (
                      <table className="numbers backs" data-testid="backs">
                        <thead>
                          <tr>
                            <th />
                            <th title={t.review.headersTitle}>{t.review.headers}</th>
                            <th title={t.review.beatenBehindTitle}>{t.review.beatenBehind}</th>
                            <th title={t.review.stoppedPassedTitle}>{t.review.stoppedPassed}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {review.backs.map((b) => (
                            <tr key={b.name}>
                              <td>{b.name}</td>
                              <td>{b.headers}</td>
                              <td>{b.behind}</td>
                              <td>{b.duels}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </section>
                </div>
                {review.before.length > 0 && (
                  <section className="before" data-testid="before">
                    <p className="eyebrow">{t.review.beforeYouTalked}</p>
                    <ul className="happened">
                      {review.before.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {review.informed.length > 0 && (
                  <details className="before" data-testid="informed">
                    <summary className="eyebrow">{t.review.whatYouHadSeen}</summary>
                    <ul className="happened">
                      {review.informed.map((c) => (
                        <li key={c}>{c}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {review.incidents.length > 0 && (
                  <div className="incidents">
                    <p className="eyebrow">{t.review.watchAgain}</p>
                    {review.incidents.map((inc, n) => (
                      <button key={inc.clipId} className="btn small" data-testid={`replay-${n}`} disabled={!online} onClick={() => connection.send({ type: 'play_clip', clipId: inc.clipId })}>
                        {t.review.moment(inc.clock, inc.text)}
                      </button>
                    ))}
                  </div>
                )}
                <details className="numbers-wrap" data-testid="numbers">
                  <summary className="eyebrow">{t.review.matchNumbers}</summary>
                  <table className="numbers">
                    <thead>
                      <tr>
                        <th />
                        <th>{match.home.shortName}</th>
                        <th>{match.away.shortName}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {review.numbers.map((n) => (
                        <tr key={n.label}>
                          <td>{n.label}</td>
                          <td>{n.ours}</td>
                          <td>{n.theirs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </details>
                <div className="review-actions">
                  <button className="btn primary" data-testid="next-day" disabled={!online} onClick={() => connection.send({ type: 'next_day' })}>
                    {review.next === 'clubday' ? t.review.onToThursday : t.review.onToMonday}
                  </button>
                  <button className="btn" data-testid="replay-match" disabled={!online} onClick={() => connection.send({ type: 'restart_passage' })}>
                    {t.review.replay}
                  </button>
                </div>
              </div>
            )}
            {room.tv && (
              <div className="clip-tag">{t.match.clipTag(room.tv.title)}</div>
            )}
          </div>

          <div className="tv-foot">
            <span className={`live ${board.phase === 'live' ? 'on' : ''}`}>
              <i /> {board.phase === 'live' ? t.match.live : board.phase === 'pre' ? t.match.standby : t.match.ended}
            </span>
            {board.phase === 'live' && board.speed > 1 && (
              <span className="skipping" data-testid="skipping" title={t.match.skippingTitle}>
                {t.match.skipping}
              </span>
            )}
            {room.phase === 'matchday' && board.phase === 'live' && <WatchPicker watch={room.watch} online={online} compact />}
            <span className="key">
              <i className="k-line" style={{ borderLeftColor: match.home.kit.shirt }} /> {t.match.keyBackLine}
            </span>
            <span className="key">
              <i className="k-ring" /> {t.match.keyOnBall}
            </span>
            <span className="key">
              <i className="k-captain" /> {t.match.keyCaptain}
            </span>
            <span className="key">
              <i className="k-pin" style={{ background: seatColor(me?.seat ?? 0) }} /> {t.match.keyPoint}
            </span>
          </div>
        </div>
      </section>

      <aside className="side">
        <Seats members={room.members} youId={you.memberId} ballot={room.ballot} />
        <VoiceBar room={room} youId={you.memberId} bell={false} />
        {review && <Standing standing={room.standing} compact />}

        <section className="panel">
          <h3 className="plate">{room.instruction.title}</h3>
          {room.fixture === 2 && (
            <div className="diagrams">
              <figure>
                <LineDiagram kind="high" active={plan !== 'deep'} shirt={match.home.kit.shirt} />
              </figure>
              <figure>
                <LineDiagram kind="deep" active={plan === 'deep'} shirt={match.home.kit.shirt} />
              </figure>
            </div>
          )}
          <ul className="plans" data-testid="plans">
            {room.instruction.options.map((o) => {
              const proposal = room.proposals.find((p) => p.label === o.label);
              return (
                <li key={o.label} className={o.active ? 'active' : ''}>
                  <p className="plan-name" data-testid={o.active ? 'plan' : undefined}>
                    {o.label}
                    {o.active && <span className="tag">{t.match.currentPlan}</span>}
                  </p>
                  {!o.active && <p className="small">{o.terms}</p>}
                  {proposal && (
                    <button className="btn wide" data-testid={`propose-${proposal.actionId}`} title={o.terms} disabled={!online || !proposal.available} onClick={() => connection.send({ type: 'propose', actionId: proposal.actionId })}>
                      {t.match.propose(proposal.label)}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="muted small" data-testid="plan-source">
            {room.instruction.decidedBy
              ? t.match.decidedBy(room.instruction.decidedBy.yes, room.instruction.decidedBy.no, formatClock(room.instruction.decidedBy.clockSec), room.instruction.decidedBy.proposerName)
              : ''}
          </p>
          {adjusting && (
            <p className="adjusting" data-testid="adjusting">
              {t.match.reacted(board.adoptedCount, 11)}
            </p>
          )}
          {blocked && <p className="muted small">{blocked}</p>}
          {onlineCount < 2 && <p className="muted small">{t.match.needTwo}</p>}
        </section>

        {room.ballot && <BallotPaper ballot={room.ballot} members={room.members} />}
        {!room.ballot && room.lastBallot && <BallotPaper ballot={room.lastBallot} members={room.members} />}
        {state.notice && (
          <p className="alert" role="alert">
            {state.notice.text}
          </p>
        )}

        {room.notebook && (
          <section className="panel" data-testid="notebook">
            <h3 className="plate">{t.match.notebook}</h3>
            {room.notebook.yours ? (
              <>
                <button className="btn wide" data-testid="note-moment" disabled={!online || board.phase !== 'live' || room.notebook.left === 0} onClick={() => connection.send({ type: 'mark' })}>
                  {t.match.noteMoment(room.notebook.left)}
                </button>
              </>
            ) : (
              <p className="small muted">{room.notebook.keeper ? t.match.hasNotebook(room.notebook.keeper) : t.match.nobodyNotebook}</p>
            )}
            {room.notebook.notes.length > 0 && <p className="small">{t.match.noted(room.notebook.notes)}</p>}
          </section>
        )}

        {room.moments.length > 0 && (
          <section className="panel" data-testid="moments">
            <h3 className="plate">{t.match.moments}</h3>
            <ul className="moments">
              {[...room.moments].reverse().slice(0, 4).map((m, i) => (
                <li key={`${m.clock}-${i}`}>
                  <time>{m.clock}</time> {m.text}
                </li>
              ))}
            </ul>
          </section>
        )}

        <Eleven lineup={room.lineup} title={t.match.ourDefence} />

        {room.promises.map((p) => (
          <article key={p.terms} className={`promise-card ${p.status}`} data-testid="promise">
            <p className="report-dept">{t.promise[p.status]}</p>
            <h4>{p.terms}</h4>
          </article>
        ))}

        {room.decisions.length > 0 && (
          <section className="panel">
            <details>
              <summary className="plate">{t.match.votesSoFar(room.decisions.length)}</summary>
              <ul className="decisions">
                {room.decisions.map((d, i) => (
                  <li key={i} className={d.passed && !d.voided ? 'ok' : 'no'}>
                    <b>{d.label}</b>
                    <span>{t.match.decision[d.passed ? (d.voided ? 'tooLate' : 'yes') : 'no'](d.yes, d.no, d.proposer)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        )}

        <Minutes log={room.log} />
      </aside>
    </div>
  );
}
