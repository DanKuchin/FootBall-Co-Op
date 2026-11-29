import { Suspense, lazy, useEffect, useState } from 'react';
import {
  ACTIONS,
  LINE_HEIGHT_LABEL,
  formatClock,
  type ActionId,
  type BallotView,
  type MemberView,
} from '@fc/shared';
import { connection, type ConnState } from './connection';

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
  const room = state.room!;
  const match = state.match!;
  const board = state.board!;
  const you = state.you!;
  const online = state.status === 'online';
  const [copied, setCopied] = useState(false);
  const now = useNow(!!room.ballot);

  useEffect(() => {
    if (!state.notice) return;
    const id = setTimeout(() => connection.dismissNotice(), 4000);
    return () => clearTimeout(id);
  }, [state.notice]);

  const nameOf = (id: string) => room.members.find((m) => m.id === id)?.name ?? 'Someone';
  const onlineCount = room.members.filter((m) => m.connected).length;
  const plan = room.instruction.lineHeight;
  const nextAction: ActionId = plan === 'deep' ? 'line.push' : 'line.drop';
  const adjusting = board.phase === 'live' && board.lineHeight === plan && board.adoptedCount < 11;

  let proposeHint = '';
  if (board.phase === 'pre') proposeHint = 'Proposals open at kick-off.';
  else if (board.phase === 'finished') proposeHint = 'The passage has ended.';
  else if (room.ballot) proposeHint = 'One vote at a time.';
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

  return (
    <div className="room">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          Boardroom
        </div>
        <div className="room-code">
          Room <strong>{room.code}</strong>
          <button className="btn small" onClick={copyInvite}>
            {copied ? 'Link copied' : 'Copy invite link'}
          </button>
        </div>
        <div className={`conn ${online ? 'ok' : 'bad'}`} role="status">
          <span className="dot" />
          {online ? 'Connected' : 'Reconnecting…'}
        </div>
        <button className="link" onClick={() => connection.leave()}>
          Leave
        </button>
      </header>

      <div className="layout">
        <section className="stage">
          <div className="scoreboard" aria-live="off">
            <div className="team home">
              <span className="swatch" style={{ background: match.home.kit.shirt }} />
              <span className="team-name">{match.home.name}</span>
              <span className="tag">us</span>
            </div>
            <div className="score" data-testid="score">
              {board.score[0]}–{board.score[1]}
            </div>
            <div className="team away">
              <span className="team-name">{match.away.name}</span>
              <span className="swatch" style={{ background: match.away.kit.shirt }} />
            </div>
            <div className={`clock ${board.phase}`} data-testid="clock">
              {formatClock(board.clockSec)}
            </div>
          </div>

          <div className="pitch-frame">
            <Suspense fallback={<div className="pitch-loading">Loading the pitch…</div>}>
              <PitchView info={match} />
            </Suspense>

            {room.ballot && (
              <div className="vote-banner" role="alert">
                <span className="vote-tag">Vote</span>
                <strong>{room.ballot.label}</strong>
                <span className="muted">proposed by {nameOf(room.ballot.proposerId)}</span>
              </div>
            )}

            {board.phase === 'pre' && (
              <div className="pitch-overlay">
                <p className="eyebrow">{match.title}</p>
                <h2>
                  {match.home.name} {board.score[0]}–{board.score[1]} {match.away.name}, {formatClock(board.clockSec)}
                </h2>
                <p>
                  {onlineCount < 2
                    ? 'Share the invite link. You can start alone, but a vote needs two of you.'
                    : 'Everyone here? Start the passage when you are ready.'}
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

          <div className="legend">
            <span>
              <i className="key line" style={{ borderLeftColor: match.home.kit.shirt }} /> our back line
            </span>
            <span>
              <i className="key ring" /> on the ball
            </span>
            <span>
              <i className="key captain" /> captain
            </span>
            <span className="spacer" />
            {board.phase !== 'pre' && (
              <button className="link" disabled={!online} onClick={() => connection.send({ type: 'restart_passage' })}>
                Reset passage (test control)
              </button>
            )}
          </div>
        </section>

        <aside className="side">
          <section className="panel">
            <h3>Board</h3>
            <ul className="members">
              {room.members.map((m) => (
                <li key={m.id} className={m.connected ? '' : 'away'}>
                  <span className={`dot ${m.connected ? 'on' : 'off'}`} />
                  {m.name}
                  {m.id === you.memberId && <span className="tag">you</span>}
                  {!m.connected && <span className="muted small">away</span>}
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h3>Defensive line</h3>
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
            {proposeHint && <p className="muted small hint">{proposeHint}</p>}
          </section>

          {room.ballot && (
            <BallotCard
              ballot={room.ballot}
              members={room.members}
              youId={you.memberId}
              remainingMs={room.ballot.expiresAtMs - (now + state.clockOffsetMs)}
              disabled={!online}
            />
          )}
          {!room.ballot && room.lastBallot && <ResultCard ballot={room.lastBallot} />}

          {state.notice && (
            <p className="alert" role="alert">
              {state.notice.text}
            </p>
          )}

          <section className="panel log">
            <h3>Record</h3>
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

function BallotCard({
  ballot,
  members,
  youId,
  remainingMs,
  disabled,
}: {
  ballot: BallotView;
  members: MemberView[];
  youId: string;
  remainingMs: number;
  disabled: boolean;
}) {
  const { yes } = tallyOf(ballot);
  const eligible = ballot.eligible.includes(youId);
  const mine = ballot.votes[youId];
  const total = ballot.expiresAtMs - ballot.openedAtMs;
  const left = Math.max(0, Math.min(total, remainingMs));
  const vote = (choice: 'yes' | 'no') => connection.send({ type: 'vote', ballotId: ballot.id, choice });

  return (
    <section className="panel ballot" data-testid="ballot">
      <p className="eyebrow">Formal vote</p>
      <h3 className="ballot-title">{ballot.label}</h3>
      <p className="terms">{ballot.terms}</p>
      <ul className="votes">
        {ballot.eligible.map((id) => {
          const v = ballot.votes[id];
          return (
            <li key={id} className={v ?? 'pending'}>
              <span className="mark">{v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '…'}</span>
              {members.find((m) => m.id === id)?.name ?? 'Member'}
              {id === ballot.proposerId && <span className="muted small">proposer</span>}
            </li>
          );
        })}
      </ul>
      <p className="muted small">
        {yes} of {ballot.threshold} yes votes needed · {Math.ceil(left / 1000)}s left. If it does not pass, the current
        plan stays.
      </p>
      <div className="timer">
        <div style={{ width: `${(left / total) * 100}%` }} />
      </div>
      {!eligible ? (
        <p className="muted small">This vote opened before you were in the room.</p>
      ) : mine ? (
        <p className="muted small">You voted {mine}. Votes are final.</p>
      ) : (
        <div className="vote-buttons">
          <button className="btn yes" disabled={disabled} onClick={() => vote('yes')}>
            Vote yes
          </button>
          <button className="btn no" disabled={disabled} onClick={() => vote('no')}>
            Vote no
          </button>
        </div>
      )}
    </section>
  );
}

function ResultCard({ ballot }: { ballot: BallotView }) {
  const { yes, no } = tallyOf(ballot);
  const passed = ballot.status === 'passed';
  return (
    <section className={`panel result ${passed ? 'passed' : 'failed'}`} data-testid="ballot-result">
      <p className="eyebrow">Last vote</p>
      <h3 className="ballot-title">{ballot.label}</h3>
      <p>
        {passed
          ? `Approved ${yes}–${no}. The instruction went to the players.`
          : ballot.reason === 'expired'
            ? `Expired at ${yes}–${no}. The current plan stays.`
            : `Not approved, ${yes}–${no}. The current plan stays.`}
      </p>
    </section>
  );
}
