import { Suspense, lazy, useEffect, useState } from 'react';
import {
  ACTIONS,
  LINE_HEIGHT_LABEL,
  MAX_MEMBERS,
  formatClock,
  type ActionId,
  type BallotView,
  type MemberView,
  type VoteChoice,
} from '@fc/shared';
import { connection, type ConnState } from './connection';
import { LineDiagram, PixelAvatar } from './PixelAvatar';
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

const castVote = (ballot: BallotView, choice: VoteChoice) =>
  connection.send({ type: 'vote', ballotId: ballot.id, choice });

export function RoomScreen({ state }: { state: ConnState }) {
  const room = state.room!;
  const match = state.match!;
  const board = state.board!;
  const you = state.you!;
  const online = state.status === 'online';
  const ballot = room.ballot;
  const [copied, setCopied] = useState(false);
  const now = useNow(!!ballot);

  useEffect(() => {
    if (!state.notice) return;
    const id = setTimeout(() => connection.dismissNotice(), 4000);
    return () => clearTimeout(id);
  }, [state.notice]);

  const canVote = !!ballot && online && ballot.eligible.includes(you.memberId) && !ballot.votes[you.memberId];

  // Vote without taking your eyes off the match.
  useEffect(() => {
    if (!ballot || !canVote) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      const key = e.key.toLowerCase();
      if (key === 'y') castVote(ballot, 'yes');
      else if (key === 'n') castVote(ballot, 'no');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ballot, canVote]);

  const memberOf = (id: string) => room.members.find((m) => m.id === id);
  const onlineCount = room.members.filter((m) => m.connected).length;
  const plan = room.instruction.lineHeight;
  const nextAction: ActionId = plan === 'deep' ? 'line.push' : 'line.drop';
  const adjusting = board.phase === 'live' && board.lineHeight === plan && board.adoptedCount < 11;

  let proposeHint = '';
  if (board.phase === 'pre') proposeHint = 'Proposals open at kick-off.';
  else if (board.phase === 'finished') proposeHint = 'The passage has ended.';
  else if (ballot) proposeHint = 'One vote at a time.';
  else if (onlineCount < 2) proposeHint = 'A vote needs at least two board members online.';

  const copyInvite = async () => {
    const link = `${location.origin}${location.pathname}?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Copy this invite link', link);
    }
  };

  const seats: Array<MemberView | null> = Array.from({ length: MAX_MEMBERS }, (_, i) => room.members.find((m) => m.seat === i) ?? null);

  return (
    <div className="room">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          The Boardroom
        </div>
        <div className="plaque">
          <span>Room</span>
          <strong>{room.code}</strong>
        </div>
        <button className="btn small" onClick={copyInvite}>
          {copied ? 'Link copied' : 'Copy invite link'}
        </button>
        <div className={`conn ${online ? 'ok' : 'bad'}`} role="status">
          <span className="lamp" />
          {online ? 'Connected' : 'Reconnecting…'}
        </div>
        <button className="link" onClick={() => connection.leave()}>
          Leave
        </button>
      </header>

      <div className="layout">
        <section className="stage">
          <div className="tv">
            <div className="led" aria-live="off">
              <div className="led-team">
                <span className="swatch" style={{ background: match.home.kit.shirt }} />
                <span className="led-name">{match.home.name}</span>
                <span className="us">us</span>
              </div>
              <div className="led-score" data-testid="score">
                {board.score[0]}–{board.score[1]}
              </div>
              <div className="led-team right">
                <span className="led-name">{match.away.name}</span>
                <span className="swatch" style={{ background: match.away.kit.shirt }} />
              </div>
              <div className={`led-clock phase-${board.phase}`} data-testid="clock">
                {formatClock(board.clockSec)}
              </div>
            </div>

            <div className="screen">
              <Suspense fallback={<div className="pitch-loading">Tuning the TV…</div>}>
                <PitchView info={match} />
              </Suspense>

              {ballot && (
                <VoteBar
                  ballot={ballot}
                  members={room.members}
                  youId={you.memberId}
                  canVote={canVote}
                  remainingMs={ballot.expiresAtMs - (now + state.clockOffsetMs)}
                />
              )}

              {board.phase === 'pre' && (
                <div className="pitch-overlay">
                  <p className="eyebrow">{match.title}</p>
                  <h2>
                    {match.home.name} {board.score[0]}–{board.score[1]} {match.away.name} · {formatClock(board.clockSec)}
                  </h2>
                  <ul className="briefing">
                    <li>
                      We are <b style={{ color: '#ff8fa3' }}>{match.home.name}</b>, attacking left to right.
                    </li>
                    <li>The dashed line on the grass is our back four. It starts high.</li>
                    <li>Their forwards are quicker than our captain. Watch the space behind him.</li>
                    <li>Click the pitch to point at something. Changing the plan takes a vote.</li>
                  </ul>
                  <p className="muted">
                    {onlineCount < 2
                      ? 'Share the invite link. You can start alone, but a vote needs two of you.'
                      : `${onlineCount} of you are here. Start when everyone is ready.`}
                  </p>
                  <button className="btn primary" disabled={!online} onClick={() => connection.send({ type: 'kick_off' })}>
                    Kick off
                  </button>
                </div>
              )}
              {board.phase === 'finished' && (
                <div className="pitch-overlay">
                  <p className="eyebrow">Passage complete</p>
                  <h2>
                    {match.home.name} {board.score[0]}–{board.score[1]} {match.away.name}
                  </h2>
                  <button className="btn primary" disabled={!online} onClick={() => connection.send({ type: 'restart_passage' })}>
                    Run it again
                  </button>
                </div>
              )}
            </div>

            <div className="tv-foot">
              <span className={`live ${board.phase === 'live' ? 'on' : ''}`}>
                <i /> {board.phase === 'live' ? 'Live' : board.phase === 'pre' ? 'Standby' : 'Ended'}
              </span>
              <span className="key">
                <i className="k-line" style={{ borderLeftColor: match.home.kit.shirt }} /> our back line
              </span>
              <span className="key">
                <i className="k-ring" /> on the ball
              </span>
              <span className="key">
                <i className="k-captain" /> captain
              </span>
              <span className="key">
                <i className="k-pin" style={{ background: seatColor(memberOf(you.memberId)?.seat ?? 0) }} /> click the pitch to point
              </span>
              <span className="spacer" />
              {board.phase !== 'pre' && (
                <button className="link" disabled={!online} onClick={() => connection.send({ type: 'restart_passage' })}>
                  Reset passage (test control)
                </button>
              )}
            </div>
          </div>
        </section>

        <aside className="side">
          <section className="panel">
            <h3 className="plate">The board</h3>
            <ul className="seats">
              {seats.map((m, i) =>
                m ? (
                  <li key={m.id} className={m.connected ? '' : 'away'}>
                    <PixelAvatar seat={m.seat} away={!m.connected} />
                    <span className="seat-name">{m.name}</span>
                    <span className="seat-note">
                      {m.id === you.memberId ? 'you' : m.connected ? 'at the table' : 'away'}
                    </span>
                    {ballot && <VoteBadge ballot={ballot} memberId={m.id} />}
                  </li>
                ) : (
                  <li key={`empty-${i}`} className="empty">
                    <span className="chair" aria-hidden="true" />
                    <span className="seat-name">Empty seat</span>
                    <span className="seat-note">send the invite link</span>
                  </li>
                ),
              )}
            </ul>
          </section>

          <section className="panel">
            <h3 className="plate">Defensive line</h3>
            <div className="diagrams">
              <figure>
                <LineDiagram kind="high" active={plan !== 'deep'} shirt={match.home.kit.shirt} />
                <figcaption>High</figcaption>
              </figure>
              <figure>
                <LineDiagram kind="deep" active={plan === 'deep'} shirt={match.home.kit.shirt} />
                <figcaption>Deep</figcaption>
              </figure>
            </div>
            <p className="plan" data-testid="plan">
              {LINE_HEIGHT_LABEL[plan]}
            </p>
            <p className="muted small" data-testid="plan-source">
              {room.instruction.decidedBy
                ? `Approved ${room.instruction.decidedBy.yes}–${room.instruction.decidedBy.no} at ${formatClock(room.instruction.decidedBy.clockSec)}, proposed by ${room.instruction.decidedBy.proposerName}.`
                : 'The plan the team started with.'}
            </p>
            {adjusting && (
              <p className="adjusting" data-testid="adjusting">
                {board.adoptedCount} of 11 players have reacted
              </p>
            )}
            <button
              className="btn wide"
              disabled={!online || !!proposeHint}
              onClick={() => connection.send({ type: 'propose', actionId: nextAction })}
            >
              Propose: {ACTIONS[nextAction].label}
            </button>
            {proposeHint && <p className="muted small">{proposeHint}</p>}
          </section>

          {ballot && <BallotPaper ballot={ballot} members={room.members} />}
          {!ballot && room.lastBallot && <BallotPaper ballot={room.lastBallot} members={room.members} />}

          {state.notice && (
            <p className="alert" role="alert">
              {state.notice.text}
            </p>
          )}

          <section className="panel log">
            <h3 className="plate">Minutes</h3>
            <ol>
              {[...room.log].reverse().map((entry) => (
                <li key={entry.seq} className={entry.kind}>
                  <time>{formatClock(entry.clockSec)}</time>
                  <span>{entry.text}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}

function tallyOf(b: BallotView) {
  const votes = Object.values(b.votes);
  return { yes: votes.filter((v) => v === 'yes').length, no: votes.filter((v) => v === 'no').length };
}

function VoteBadge({ ballot, memberId }: { ballot: BallotView; memberId: string }) {
  if (!ballot.eligible.includes(memberId)) return <span className="vote-badge none">no vote</span>;
  const v = ballot.votes[memberId];
  return <span className={`vote-badge ${v ?? 'pending'}`}>{v ?? '…'}</span>;
}

/** The formal vote, announced across the top of the TV so nobody has to look away from the match. */
function VoteBar({
  ballot,
  members,
  youId,
  canVote,
  remainingMs,
}: {
  ballot: BallotView;
  members: MemberView[];
  youId: string;
  canVote: boolean;
  remainingMs: number;
}) {
  const total = ballot.expiresAtMs - ballot.openedAtMs;
  const left = Math.max(0, Math.min(total, remainingMs));
  const proposer = members.find((m) => m.id === ballot.proposerId);
  const mine = ballot.votes[youId];
  const eligible = ballot.eligible.includes(youId);
  const { yes } = tallyOf(ballot);

  return (
    <div className="vote-bar" role="alert" data-testid="ballot">
      <div className="vote-main">
        <span className="vote-tag">
          Vote <b>{Math.ceil(left / 1000)}s</b>
        </span>
        <strong className="vote-label">{ballot.label}</strong>
        <span className="vote-by">
          {proposer && <PixelAvatar seat={proposer.seat} size={22} />}
          {proposer?.name ?? 'Someone'}
        </span>
        <span className="pips" aria-label={`${yes} of ${ballot.threshold} yes votes needed`}>
          {ballot.eligible.map((id) => {
            const m = members.find((x) => x.id === id);
            const v = ballot.votes[id];
            return (
              <i
                key={id}
                className={`pip ${v ?? 'pending'}`}
                style={{ borderColor: seatColor(m?.seat ?? 0) }}
                title={`${m?.name ?? 'Member'}: ${v ?? 'not voted yet'}`}
              />
            );
          })}
          <span className="need">
            {yes}/{ballot.threshold} yes
          </span>
        </span>
        <span className="vote-actions">
          {canVote ? (
            <>
              <button className="btn yes" aria-label="Vote yes" onClick={() => castVote(ballot, 'yes')}>
                <kbd>Y</kbd> Yes
              </button>
              <button className="btn no" aria-label="Vote no" onClick={() => castVote(ballot, 'no')}>
                <kbd>N</kbd> No
              </button>
            </>
          ) : !eligible ? (
            <span className="vote-note">Opened before you sat down</span>
          ) : mine ? (
            <span className="vote-note">You voted {mine}</span>
          ) : (
            <span className="vote-note">Reconnecting…</span>
          )}
        </span>
      </div>
      <div className="timer">
        <div style={{ width: `${(left / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** The paper record of a vote: the exact terms, who voted how, and the stamp once it is settled. */
function BallotPaper({ ballot, members }: { ballot: BallotView; members: MemberView[] }) {
  const { yes, no } = tallyOf(ballot);
  const open = ballot.status === 'open';
  const passed = ballot.status === 'passed';
  return (
    <section className={`paper ${ballot.status}`} data-testid={open ? 'ballot-paper' : 'ballot-result'}>
      <p className="paper-kicker">{open ? 'Formal vote' : 'Last vote'}</p>
      <h3>{ballot.label}</h3>
      <p className="terms">{ballot.terms}</p>
      <ul className="votes">
        {ballot.eligible.map((id) => {
          const m = members.find((x) => x.id === id);
          const v = ballot.votes[id];
          return (
            <li key={id} className={v ?? 'pending'}>
              <span className="mark">{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '…'}</span>
              {m?.name ?? 'Member'}
              {id === ballot.proposerId && <span className="paper-note">proposer</span>}
            </li>
          );
        })}
      </ul>
      {open ? (
        <p className="paper-note">
          Needs {ballot.threshold} of {ballot.eligible.length} yes votes. If it does not pass, the current plan stays.
          Votes are final.
        </p>
      ) : (
        <>
          <p className="paper-result">
            {passed
              ? `Approved ${yes}–${no}. The instruction went to the players.`
              : ballot.reason === 'expired'
                ? `Expired at ${yes}–${no}. The current plan stays.`
                : `Not approved, ${yes}–${no}. The current plan stays.`}
          </p>
          <span className={`stamp ${passed ? 'ok' : 'no'}`}>{passed ? 'Approved' : ballot.reason === 'expired' ? 'Expired' : 'Rejected'}</span>
        </>
      )}
    </section>
  );
}
