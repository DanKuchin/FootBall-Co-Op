import {
  formatClock,
  money,
  type BallotView,
  type EvidenceCard,
  type LineupSlot,
  type LogEntry,
  type MemberView,
  type RoleId,
  type RoleView,
  type VoteChoice,
  type StandingView,
} from '@fc/shared';
import { connection } from './connection';
import { PixelAvatar } from './PixelAvatar';
import { seatColor } from './seats';

export const ROLE_SHORT: Record<RoleId, string> = {
  recruitment: 'Recruitment',
  tactics: 'Tactics',
  development: 'Development',
  analysis: 'Analysis',
};

export const castVote = (ballot: BallotView, choice: VoteChoice) =>
  connection.send({ type: 'vote', ballotId: ballot.id, choice });

export const mmss = (seconds: number) => formatClock(Math.max(0, seconds));

export function tallyOf(b: BallotView) {
  const votes = Object.values(b.votes);
  return { yes: votes.filter((v) => v === 'yes').length, no: votes.filter((v) => v === 'no').length };
}

function VoteBadge({ ballot, memberId }: { ballot: BallotView; memberId: string }) {
  if (!ballot.eligible.includes(memberId)) return <span className="vote-badge none">no vote</span>;
  const v = ballot.votes[memberId];
  return <span className={`vote-badge ${v ?? 'pending'}`}>{v ?? '…'}</span>;
}

/** The four chairs: who is here, what they run, and how they have voted. */
const SEAT_WHERE: Record<string, string> = { table: 'at the table', tv: 'at the TV', recruitment: 'recruitment desk', tactics: 'tactics board', development: 'academy board', analysis: "analyst's desk" };

/** Which way a proposal would move the supporters and the bank. Directions only. */
export function Sway({ sway }: { sway?: string[] }) {
  if (!sway?.length) return null;
  return (
    <p className="sway" data-testid="sway">
      {sway.map((s) => (
        <span key={s} className={s.includes('▼') && !s.includes('▲') ? 'down' : s.includes('▲') && !s.includes('▼') ? 'up' : ''}>
          {s}
        </span>
      ))}
    </p>
  );
}

/** What the board answers to: the supporters, the bank and the table. Numbers, not sentences. */
export function Standing({ standing, compact = false }: { standing: StandingView; compact?: boolean }) {
  const last = standing.supporters.said.at(-1);
  const lit = Math.round(standing.supporters.trust / 10);
  const us = standing.table.find((r) => r.us);
  const short = standing.bank.targetK - standing.bank.cashK;
  return (
    <section className="panel standing" data-testid="standing">
      <h3 className="plate">You answer to</h3>
      {!compact && (
        <ol className="objective">
          {standing.objective.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ol>
      )}
      <div className="judge">
        <p className="judge-name">
          Supporters <em>{standing.supporters.mood}</em>
        </p>
        <div className="trust-bar" role="img" aria-label={`Supporters' trust ${standing.supporters.trust} out of 100`} data-testid="trust">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className={i < lit ? (standing.supporters.trust < 35 ? 'on low' : 'on') : ''} />
          ))}
        </div>
        {last && !compact && (
          <p className={`said ${last.delta < 0 ? 'down' : 'up'}`}>
            {last.delta < 0 ? '▼' : '▲'} "{last.text}"
          </p>
        )}
      </div>
      <div className="judge">
        <p className="judge-name" data-testid="bank" title={standing.bank.text}>
          Bank{' '}
          <em className={standing.bank.ok ? 'ok' : 'bad'}>
            {money(standing.bank.cashK)} of {money(standing.bank.targetK)} {standing.bank.ok ? '✓' : `· ${money(short)} short`}
          </em>
        </p>
      </div>
      <div className="judge">
        <details className="league-wrap">
          <summary className="judge-name" data-testid="table-note">
            Table <em className={us?.down ? 'bad' : 'ok'}>{us ? `${us.pos}th · ${us.pts} pts` : ''}</em>
          </summary>
          <table className="league">
            <tbody>
              {standing.table.map((r) => (
                <tr key={r.name} className={`${r.us ? 'us' : ''}${r.down ? ' down' : ''}`}>
                  <td>{r.pos}</td>
                  <td>{r.name}</td>
                  <td>{r.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <p className="small">{standing.tableNote}</p>
      </div>
    </section>
  );
}

export function Seats({ members, youId, ballot, seats = 4, where = false }: { members: MemberView[]; youId: string; ballot: BallotView | null; seats?: number; where?: boolean }) {
  const chairs: Array<MemberView | null> = Array.from({ length: seats }, (_, i) => members.find((m) => m.seat === i) ?? null);
  return (
    <section className="panel">
      <h3 className="plate">The board</h3>
      <ul className="seats">
        {chairs.map((m, i) =>
          m ? (
            <li key={m.id} className={m.connected ? '' : 'away'}>
              <PixelAvatar seat={m.seat} away={!m.connected} />
              <span className="seat-name">
                {m.name}
                {m.id === youId && <span className="you"> (you)</span>}
              </span>
              <span className="seat-note">
                {!m.connected ? 'away' : m.roles.length ? m.roles.map((r) => ROLE_SHORT[r]).join(' + ') : 'no department'}
                {where && m.connected && <em className="seat-where"> · {m.at ? SEAT_WHERE[m.at] : 'walking'}</em>}
              </span>
              {m.connected && m.mic !== 'off' && <i className={`mic ${m.mic}`} title={m.mic === 'on' ? 'Microphone on' : 'Muted'} />}
              {ballot && <VoteBadge ballot={ballot} memberId={m.id} />}
            </li>
          ) : i === members.length ? (
            <li key={`empty-${i}`} className="empty">
              <span className="chair" aria-hidden="true" />
              <span className="seat-note">empty seat</span>
            </li>
          ) : null,
        )}
      </ul>
    </section>
  );
}

/** The formal vote, announced where everyone is looking, with its countdown and the Y and N keys. */
export function VoteBar({
  ballot,
  members,
  youId,
  canVote,
  remainingMs,
  docked = false,
}: {
  ballot: BallotView;
  members: MemberView[];
  youId: string;
  canVote: boolean;
  remainingMs: number;
  docked?: boolean;
}) {
  const total = ballot.expiresAtMs - ballot.openedAtMs;
  const left = Math.max(0, Math.min(total, remainingMs));
  const proposer = members.find((m) => m.id === ballot.proposerId);
  const mine = ballot.votes[youId];
  const eligible = ballot.eligible.includes(youId);
  const { yes } = tallyOf(ballot);

  return (
    <div className={`vote-bar${docked ? ' docked' : ''}`} role="alert" data-testid="ballot">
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
      {docked && <p className="vote-terms">{ballot.terms}</p>}
      {docked && <Sway sway={ballot.sway} />}
      <div className="timer">
        <div style={{ width: `${(left / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** The paper record of a vote: the exact terms, who voted how, and the stamp once it is settled. */
export function BallotPaper({ ballot, members }: { ballot: BallotView; members: MemberView[] }) {
  const { yes, no } = tallyOf(ballot);
  const open = ballot.status === 'open';
  const passed = ballot.status === 'passed' && ballot.reason !== 'expired';
  const voided = ballot.status === 'passed' && ballot.reason === 'expired';
  return (
    <section className={`paper ${ballot.status}`} data-testid={open ? 'ballot-paper' : 'ballot-result'}>
      <p className="paper-kicker">{open ? 'Formal vote' : 'Last vote'}</p>
      <h3>{ballot.label}</h3>
      <p className="terms">{ballot.terms}</p>
      <Sway sway={ballot.sway} />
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
          Needs {ballot.threshold} of {ballot.eligible.length}. Votes are final.
        </p>
      ) : (
        <>
          <p className="paper-result">
            {passed
              ? `Approved ${yes}–${no}.`
              : voided
                ? `Approved ${yes}–${no}, but the offer had gone. Nothing changed.`
                : ballot.reason === 'expired'
                  ? `Ran out of time at ${yes}–${no}. Nothing changed.`
                  : `Not approved, ${yes}–${no}. Nothing changed.`}
          </p>
          <span className={`stamp ${passed ? 'ok' : 'no'}`}>{passed ? 'Approved' : voided ? 'Too late' : ballot.reason === 'expired' ? 'Expired' : 'Rejected'}</span>
        </>
      )}
    </section>
  );
}

/** The minutes: the latest line, and the rest for anyone who wants it. */
export function Minutes({ log }: { log: LogEntry[] }) {
  const latest = log.at(-1);
  return (
    <section className="panel log">
      <details>
        <summary className="plate" data-testid="minutes">
          Minutes ({log.length})
        </summary>
        <ol>
          {[...log].reverse().map((entry) => (
            <li key={entry.seq} className={entry.kind}>
              <time>{entry.stamp}</time>
              <span>{entry.text}</span>
            </li>
          ))}
        </ol>
      </details>
      {latest && <p className="small latest">{latest.text}</p>}
    </section>
  );
}

/** A staff report. Only its department sees it until someone puts it on the table. */
export function Report({
  card,
  footer,
  from,
}: {
  card: EvidenceCard;
  footer?: React.ReactNode;
  from?: string;
}) {
  return (
    <article className="report" data-testid={`report-${card.id}`}>
      <p className="report-dept">
        {ROLE_SHORT[card.role]}
        {from && <span> · shared by {from}</span>}
      </p>
      <h4>{card.title}</h4>
      <p className="headline">{card.headline}</p>
      <details
        onToggle={(e) => {
          // Only counted: lets a session say afterwards whose evidence actually got read.
          if ((e.currentTarget as HTMLDetailsElement).open) connection.sendQuiet({ type: 'look', evidenceId: card.id });
        }}
      >
        <summary>Numbers ({card.lines.length})</summary>
        <ul>
          {card.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p className="basis">{card.basis}</p>
      </details>
      {footer && <div className="report-actions">{footer}</div>}
    </article>
  );
}

export function Eleven({ lineup, title, bench = [] }: { lineup: LineupSlot[]; title: string; bench?: LineupSlot[] }) {
  return (
    <section className="panel">
      <h3 className="plate">{title}</h3>
      <ul className="lineup">
        {[...lineup, ...bench].map((s) => (
          <li key={s.position + s.number} className={`${s.note ? 'changed' : ''}${bench.includes(s) ? ' benched' : ''}`}>
            <span className="shirt-no">{s.number}</span>
            <span className="lineup-name">
              {s.name}
              {s.captain && <b className="armband"> C</b>}
            </span>
            <span className="lineup-pos">{s.position}</span>
            {s.note && <span className="lineup-note">{s.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function roleHolder(roles: RoleView[], members: MemberView[], id: RoleId): MemberView | undefined {
  const holderId = roles.find((r) => r.id === id)?.holderId;
  return members.find((m) => m.id === holderId);
}
