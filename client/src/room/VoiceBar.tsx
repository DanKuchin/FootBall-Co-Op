import { useEffect, useReducer } from 'react';
import type { RoomView } from '@fc/shared';
import { connection } from '../connection';
import { voice } from '../voice';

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
  // Your connection to each other member who has joined voice, as both browsers report it.
  const links = room.voice.links
    .filter((l) => l.a === youId || l.b === youId)
    .map((l) => ({ name: room.members.find((m) => m.id === (l.a === youId ? l.b : l.a))?.name ?? '?', state: l.state }));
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
          {v.blocked && (
            <button className="btn wide primary" data-testid="voice-unblock" onClick={() => voice.unblock()}>
              Your browser is holding the sound back: click to hear the others
            </button>
          )}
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
      {joined && links.length > 0 && (
        <ul className="voice-links" data-testid="voice-links">
          {links.map((l) => (
            <li key={l.name} className={l.state}>
              <i className="link-lamp" />
              <b>{l.name}</b>
              {l.state === 'direct' ? 'connected' : l.state === 'relay' ? 'connected through the relay' : l.state === 'connecting' ? 'connecting…' : 'cannot connect'}
            </li>
          ))}
        </ul>
      )}
      {joined && links.some((l) => l.state === 'failed') && (
        <p className="alert small" data-testid="voice-failed">
          {v.hasRelay()
            ? 'Your browser and theirs cannot reach each other, even through the relay. Check that neither of you is on a network that blocks calls; the game itself still works.'
            : 'Your network and theirs will not connect directly, and this server has no relay (a TURN server) to fall back on. The game still works; use a phone call for now and tell whoever runs the server.'}
        </p>
      )}
      {bell && (
        <button className="btn wide bell-btn" data-testid="bell" disabled={!!room.voice.bell} onClick={() => connection.send({ type: 'bell' })}>
          {room.voice.bell ? `The bell is ringing · ${room.voice.bell.secondsLeft}s` : 'Ring the bell: everyone hears everyone'}
        </button>
      )}
    </section>
  );
}
