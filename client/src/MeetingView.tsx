import { useEffect, useState } from 'react';
import { MAX_MEMBERS, type DealView, type PreferencesView } from '@fc/shared';
import { connection, type ConnState } from './connection';
import { rich, useT, type TrainingChoice } from './i18n';
import { PixelAvatar } from './PixelAvatar';
import { VoiceBar } from './room/VoiceBar';
import { Minutes, Seats, Standing, mmss, roleHolder } from './parts';


/** Set once this browser has seen the secretary's handover in the lobby. */
let sawHandover = false;
export const hasSeenHandover = () => sawHandover;

/** Before the meeting: read the situation, take a department, open the meeting. */
export function LobbyView({ state }: { state: ConnState }) {
  const { t } = useT();
  sawHandover = true;
  const room = state.room!;
  const you = state.you!;
  const online = state.status === 'online';
  const here = room.members.filter((m) => m.connected).length;
  return (
    <div className="lobby-room">
      <section className="panel handover">
        <h3 className="plate">{t.lobby.secretary}</h3>
        {room.handover.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>

      <section className="departments">
        <h3 className="plate">{t.lobby.takeDepartment}</h3>
        <div className="dept-grid">
          {room.roles.map((role) => {
            const holder = roleHolder(room.roles, room.members, role.id);
            const mine = holder?.id === you.memberId;
            return (
              <article key={role.id} className={`dept${mine ? ' mine' : ''}${holder && !mine ? ' taken' : ''}`}>
                <h4>{role.title}</h4>
                <p className="dept-q">{role.question}</p>
                <div className="dept-foot">
                  {holder ? (
                    <span className="dept-holder">
                      <PixelAvatar seat={holder.seat} size={26} /> {mine ? t.lobby.yours : holder.name}
                    </span>
                  ) : (
                    <span className="muted">{t.lobby.free}</span>
                  )}
                  <button
                    className="btn small"
                    data-testid={`take-${role.id}`}
                    disabled={!online || (!!holder && !mine)}
                    onClick={() => connection.send({ type: 'claim_role', role: role.id })}
                  >
                    {mine ? t.lobby.giveUp : t.lobby.take[role.id]}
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
          <h3 className="plate">{t.lobby.ready}</h3>
          <p className="small">{here < 2 ? t.lobby.needTwo : t.lobby.startsClock}</p>
          <button className="btn primary wide" data-testid="open-meeting" disabled={!online} onClick={() => connection.send({ type: 'open_meeting' })}>
            {t.lobby.openMeeting}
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

const TRAINING_CHOICES: TrainingChoice[] = ['', 'none', 'recovery', 'restDefence', 'buildup'];

/** Thursday: each member's own view, lodged privately before anyone talks. It binds nobody. */
export function OwnView({ prefs, online }: { prefs: PreferencesView; online: boolean }) {
  const { t } = useT();
  const [pair, setPair] = useState('');
  const [training, setTraining] = useState<TrainingChoice>('');
  const [editing, setEditing] = useState(false);
  const mine = prefs.mine;
  const lodge = () => {
    const [a, b] = pair ? pair.split('+') : [null, null];
    connection.send({ type: 'prefer', a: a ?? null, b: b ?? null, training: training || null });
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
      ? t.ownView.noPreference
      : t.ownView.both(
          mine.pair ? (prefs.pairs.find((p) => p.a === mine.pair![0] && p.b === mine.pair![1])?.label ?? t.ownView.pairUnknown) : t.ownView.pairNone,
          t.ownView.onTraining[mine.training ?? ''],
        );
  return (
    <section className="panel own-view" data-testid="own-view">
      <h3 className="plate">{t.ownView.title}</h3>
      {mine && !editing ? (
        <>
          <p data-testid="own-view-lodged">{rich(t.ownView.lodged, { view: <b>{label}</b> })}</p>
          <button className="link" data-testid="own-view-change" onClick={() => setEditing(true)}>
            {t.ownView.change}
          </button>
        </>
      ) : (
        <>
          <p className="small">{t.ownView.privateNote}</p>
          <label className="field">
            <span>{t.ownView.centreBacks}</span>
            <select aria-label={t.ownView.centreBacks} data-testid="own-view-pair" value={pair} onChange={(e) => setPair(e.target.value)}>
              <option value="">{t.ownView.noPreferenceOption}</option>
              {prefs.pairs.map((p) => (
                <option key={p.label} value={`${p.a}+${p.b}`}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t.ownView.training}</span>
            <select aria-label={t.ownView.training} data-testid="own-view-training" value={training} onChange={(e) => setTraining(e.target.value as TrainingChoice)}>
              {TRAINING_CHOICES.map((value) => (
                <option key={value} value={value}>
                  {t.training[value]}
                </option>
              ))}
            </select>
          </label>
          <button className="btn primary wide" data-testid="lodge-view" disabled={!online} onClick={lodge}>
            {t.ownView.lodge}
          </button>
          {!mine && (
            <button className="btn wide" data-testid="no-preference" disabled={!online} onClick={pass}>
              {t.ownView.noPreferenceOption}
            </button>
          )}
        </>
      )}
      {prefs.waitingFor.length > 0 && (
        <p className="muted small" data-testid="own-view-deadline">
          {t.ownView.deadline(opensIn, prefs.waitingFor)}
        </p>
      )}
    </section>
  );
}
