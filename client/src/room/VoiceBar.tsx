import { useEffect, useReducer } from 'react';
import type { RoomView } from '@fc/shared';
import { connection } from '../connection';
import { keyLetter, useT } from '../i18n';
import { voice } from '../voice';

/** Re-render when the voice module changes (status, who is speaking). */
export function useVoice() {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => voice.subscribe(bump), []);
  return voice;
}

/** Microphone, who can hear you, and the bell. */
export function VoiceBar({ room, youId, bell = true }: { room: RoomView; youId: string; bell?: boolean }) {
  const { t } = useT();
  const v = useVoice();
  const joined = v.status === 'on' || v.status === 'muted';
  const heard = v.heardBy();
  const others = room.members.filter((m) => m.id !== youId && m.connected && m.mic !== 'off').length;
  // Your connection to each other member who has joined voice, as both browsers report it.
  const links = room.voice.links
    .filter((l) => l.a === youId || l.b === youId)
    .map((l) => ({ name: room.members.find((m) => m.id === (l.a === youId ? l.b : l.a))?.name ?? t.voice.unknownName, state: l.state }));
  // M mutes and unmutes, wherever you are looking.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (keyLetter(e) !== 'm' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || (el && ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      voice.toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <section className={`panel voicebar ${v.status}`} data-testid="voice">
      <h3 className="plate">{t.voice.title}</h3>
      {!joined ? (
        <>
          <button className="btn wide primary" data-testid="voice-join" disabled={v.status === 'asking'} onClick={() => void voice.join()}>
            {v.status === 'asking' ? t.voice.asking : t.voice.join}
          </button>
          <p className="muted small">
            {v.status === 'denied'
              ? t.voice.denied
              : v.status === 'unavailable'
                ? t.voice.unavailable
                : ''}
          </p>
        </>
      ) : (
        <>
          <div className="voice-row">
            <button className={`btn mic-btn ${v.status}`} data-testid="voice-mute" aria-pressed={v.status === 'muted'} onClick={() => voice.toggleMute()}>
              <i className={`mic ${v.status === 'on' ? 'on' : 'muted'}`} />
              {v.status === 'on' ? t.voice.micOn : t.voice.muted}
            </button>
            <span className={`meter${v.speaking.has(youId) ? ' live' : ''}`} title={t.voice.meterTitle} />
            <button className="link" data-testid="voice-leave" onClick={() => voice.leave()}>
              {t.voice.leave}
            </button>
          </div>
          {v.blocked && (
            <button className="btn wide primary" data-testid="voice-unblock" onClick={() => voice.unblock()}>
              {t.voice.unblock}
            </button>
          )}
          <p className="voice-who" data-testid="voice-who">
            {v.status === 'muted'
              ? t.voice.mutedHint
              : room.voice.mode === 'all'
                ? room.voice.why
                : !others
                  ? t.voice.nobodyJoined
                  : heard.length
                    ? t.voice.heardBy(heard)
                    : t.voice.nobodyNear}
          </p>
        </>
      )}
      {joined && links.length > 0 && (
        <ul className="voice-links" data-testid="voice-links">
          {links.map((l) => (
            <li key={l.name} className={l.state}>
              <i className="link-lamp" />
              <b>{l.name}</b>
              {t.voice.link[l.state]}
            </li>
          ))}
        </ul>
      )}
      {joined && links.some((l) => l.state === 'failed') && (
        <p className="alert small" data-testid="voice-failed">
          {v.hasRelay()
            ? t.voice.failedWithRelay
            : t.voice.failedNoRelay}
        </p>
      )}
      {bell && (
        <button className="btn wide bell-btn" data-testid="bell" disabled={!!room.voice.bell} onClick={() => connection.send({ type: 'bell' })}>
          {room.voice.bell ? t.voice.bellRinging(room.voice.bell.secondsLeft) : t.voice.ringBell}
        </button>
      )}
    </section>
  );
}
