import { useEffect, useState, useSyncExternalStore } from 'react';
import { LANGS, LANG_NAME, cleanName, normalizeRoomCode } from '@fc/shared';
import { connection, hasSeat, rememberedName, roomCodeFromUrl, type ConnState } from './connection';
import { setUiLang, useT, useUiLang } from './i18n';
import { RoomScreen } from './RoomScreen';

export function App() {
  const state = useSyncExternalStore(connection.subscribe, connection.getState);
  const { t } = useT();

  // An invite link for a room this browser already sits in resumes straight away.
  useEffect(() => {
    const code = roomCodeFromUrl();
    if (code && connection.getState().status === 'idle') connection.resume(code);
  }, []);

  if (state.status === 'superseded') {
    return (
      <main className="lobby">
        <div className="card">
          <h1>{t.app.supersededTitle}</h1>
          <p className="muted">{t.app.supersededBody}</p>
          <button className="btn primary" onClick={() => connection.resume(roomCodeFromUrl())}>
            {t.app.useThisTab}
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

/** The visitor's own language: what the first screen reads in, and what a room they create is played in. */
function LanguagePicker() {
  const { t } = useT();
  const chosen = useUiLang();
  return (
    <div className="lang-picker" role="group" aria-label={t.app.language} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {LANGS.map((lang) => (
        // Each language is named in itself, whatever the page is in.
        <button key={lang} className={`btn small${chosen === lang ? ' primary' : ''}`} data-testid={`lang-${lang}`} lang={lang} aria-pressed={chosen === lang} onClick={() => setUiLang(lang)}>
          {LANG_NAME[lang]}
        </button>
      ))}
    </div>
  );
}

function Lobby({ busy, error }: { busy: boolean; error: ConnState['lobbyError'] }) {
  const { t } = useT();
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
          <p className="muted">{t.app.returning(invited)}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="lobby">
      <div className="card">
        <LanguagePicker />
        <div className="crest" aria-hidden="true" />
        <p className="eyebrow">{t.app.eyebrow}</p>
        <h1>{t.app.title}</h1>
        <p className="muted">{t.app.intro}</p>

        {error && (
          <p className="alert" role="alert" data-testid="lobby-error">
            {t.errors[error.key] ?? error.message}
          </p>
        )}

        <label className="field">
          <span>{t.app.nameLabel}</span>
          <input
            value={name}
            maxLength={20}
            autoFocus
            placeholder={t.app.namePlaceholder}
            data-testid="name-input"
            onChange={(e) => setName(e.target.value)}
            autoComplete="nickname"
          />
        </label>

        {invited ? (
          <button className="btn primary wide" data-testid="join-room" disabled={!validName || busy} onClick={() => connection.joinRoom(invited, name)}>
            {busy ? t.app.joining : t.app.joinRoomCode(invited)}
          </button>
        ) : (
          <>
            <button className="btn primary wide" data-testid="create-room" disabled={!validName || busy} onClick={() => connection.createRoom(name)}>
              {busy ? t.app.connecting : t.app.createRoom}
            </button>
            <button className="btn wide" data-testid="demo-thursday" disabled={!validName || busy} onClick={() => connection.createRoom(name, 'thursday')}>
              {t.app.startThursday}
            </button>
            <div className="divider">{t.app.orJoin}</div>
            <form
              className="join-row"
              onSubmit={(e) => {
                e.preventDefault();
                if (validName && validCode && !busy) connection.joinRoom(code, name);
              }}
            >
              {/* Room codes are Latin letters and digits in every language. */}
              <input
                className="code-input"
                value={code}
                maxLength={4}
                placeholder={t.app.codePlaceholder}
                aria-label={t.app.codeLabel}
                data-testid="code-input"
                dir="ltr"
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                autoComplete="off"
                spellCheck={false}
              />
              <button className="btn" type="submit" data-testid="join-room" disabled={!validName || !validCode || busy}>
                {t.app.joinRoom}
              </button>
            </form>
          </>
        )}
        {invited && (
          <button className="link" onClick={() => (location.href = location.pathname)}>
            {t.app.createInstead}
          </button>
        )}
      </div>
    </main>
  );
}
