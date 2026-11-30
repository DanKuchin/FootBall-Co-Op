import { useEffect, useState, useSyncExternalStore } from 'react';
import { cleanName, normalizeRoomCode } from '@fc/shared';
import { connection, hasSeat, rememberedName, roomCodeFromUrl } from './connection';
import { RoomScreen } from './RoomScreen';

export function App() {
  const state = useSyncExternalStore(connection.subscribe, connection.getState);

  // An invite link for a room this browser already sits in resumes straight away.
  useEffect(() => {
    const code = roomCodeFromUrl();
    if (code && connection.getState().status === 'idle') connection.resume(code);
  }, []);

  if (state.status === 'superseded') {
    return (
      <main className="lobby">
        <div className="card">
          <h1>Open in another tab</h1>
          <p className="muted">Your seat in this room moved to a newer tab or window. Each board member has one seat.</p>
          <button className="btn primary" onClick={() => connection.resume(roomCodeFromUrl())}>
            Use this tab instead
          </button>
        </div>
      </main>
    );
  }

  if (state.you && state.room && state.match && state.board) {
    return <RoomScreen state={state} />;
  }
  return <Lobby busy={state.status === 'connecting'} error={state.lobbyError} />;
}

function Lobby({ busy, error }: { busy: boolean; error: string | null }) {
  const invited = roomCodeFromUrl();
  const [name, setName] = useState(rememberedName);
  const [code, setCode] = useState(invited);
  const validName = cleanName(name).length > 0;
  const validCode = normalizeRoomCode(code).length === 4;
  const resuming = busy && !!invited && hasSeat(invited);

  if (resuming) {
    return (
      <main className="lobby">
        <div className="card">
          <p className="muted">Returning to room {invited}…</p>
        </div>
      </main>
    );
  }

  return (
    <main className="lobby">
      <div className="card">
        <div className="crest" aria-hidden="true" />
        <p className="eyebrow">Co-op Football Management</p>
        <h1>The Boardroom</h1>
        <p className="muted">
          Open a room, send the link to your friends, and run the club by vote. Up to four of you watch the same match
          on the boardroom TV.
        </p>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <label className="field">
          <span>Your name</span>
          <input
            value={name}
            maxLength={20}
            autoFocus
            placeholder="e.g. Sam"
            onChange={(e) => setName(e.target.value)}
            autoComplete="nickname"
          />
        </label>

        {invited ? (
          <button className="btn primary wide" disabled={!validName || busy} onClick={() => connection.joinRoom(invited, name)}>
            {busy ? 'Joining…' : `Join room ${invited}`}
          </button>
        ) : (
          <>
            <button className="btn primary wide" disabled={!validName || busy} onClick={() => connection.createRoom(name)}>
              {busy ? 'Connecting…' : 'Create room'}
            </button>
            <button className="btn wide" data-testid="demo-thursday" disabled={!validName || busy} onClick={() => connection.createRoom(name, 'thursday')}>
              Or start on Thursday: pick Saturday's team (10 minutes)
            </button>
            <div className="divider">or join a friend</div>
            <form
              className="join-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (validName && validCode && !busy) connection.joinRoom(code, name);
              }}
            >
              <input
                className="code-input"
                value={code}
                maxLength={4}
                placeholder="CODE"
                aria-label="Room code"
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                autoComplete="off"
                spellCheck={false}
              />
              <button className="btn" type="submit" disabled={!validName || !validCode || busy}>
                Join room
              </button>
            </form>
          </>
        )}
        {invited && (
          <button className="link" onClick={() => (location.href = location.pathname)}>
            Create a different room instead
          </button>
        )}
      </div>
    </main>
  );
}
