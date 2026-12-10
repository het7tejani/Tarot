import React, {useCallback, useEffect, useRef, useState} from 'react';
import './chat.css';

type Message = {seq: number; id: string; sender: 'buyer' | 'owner'; body: string; created_at: number};
type Stage = 'loading' | 'email' | 'code' | 'chat';

async function call(path: string, body?: unknown) {
  const response = await fetch(path, body === undefined ? {method: 'GET'} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error((data as {error?: string}).error || 'request_failed') as Error & {code?: string};
    error.code = (data as {error?: string}).error;
    throw error;
  }
  return data as Record<string, unknown>;
}

const friendly: Record<string, string> = {
  invalid_input: 'Check what you typed and try again.',
  invalid_code: 'That code is not right, or it has expired. Send a new one.',
  try_later: 'Too many attempts just now. Please wait a few minutes.',
  email_unavailable: 'We cannot send email right now. Please try again later.',
  unauthorized: 'Please sign in again.',
  forbidden: 'This conversation is closed. Please contact the studio another way.',
};

const said = (error: unknown) => friendly[(error as {code?: string})?.code || ''] || 'Something went wrong. Please try again.';

function when(value: number) {
  return new Date(value).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'});
}

export default function MessagesPage() {
  const [stage, setStage] = useState<Stage>('loading');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const cursor = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async (reset = false) => {
    const data = await call('/api/chat/messages?after=' + (reset ? 0 : cursor.current));
    const rows = (data.messages || []) as Message[];
    setBlocked(!!(data.thread as {blocked?: boolean})?.blocked);
    if (rows.length) {
      cursor.current = rows[rows.length - 1].seq;
      setMessages((current) => (reset ? rows : [...current, ...rows]));
    } else if (reset) {
      setMessages([]);
    }
  }, []);

  useEffect(() => {
    call('/api/chat/session')
      .then((data) => {
        const who = (data as {email?: string}).email;
        if (who) setEmail(who);
        setStage('chat');
        return load(true);
      })
      .catch(() => setStage('email'));
  }, [load]);

  useEffect(() => {
    if (stage !== 'chat') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load().catch(() => {});
    }, 7000);
    return () => window.clearInterval(timer);
  }, [stage, load]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (stage === 'chat') endRef.current?.scrollIntoView({block: 'end'});
  }, [messages, stage]);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await call('/api/chat/code', {email});
      setStage('code');
      setCooldown(45);
      setNotice('If that address is right, a 6-digit code is on its way. It works for 10 minutes.');
    } catch (problem) {
      setError(said(problem));
    } finally {
      setBusy(false);
    }
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await call('/api/chat/session', {action: 'login', email, code: code.trim()});
      cursor.current = 0;
      setStage('chat');
      await load(true);
    } catch (problem) {
      setError(said(problem));
    } finally {
      setBusy(false);
    }
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await call('/api/chat/messages', {text});
      const message = data.message as Message;
      if (message) {
        cursor.current = message.seq;
        setMessages((current) => [...current, message]);
      }
      setDraft('');
    } catch (problem) {
      setError(said(problem));
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await call('/api/chat/session', {action: 'logout'}).catch(() => {});
    cursor.current = 0;
    setMessages([]);
    setDraft('');
    setCode('');
    setStage('email');
    setNotice('');
  }

  return (
    <div className="chat-page">
      <header className="chat-top">
        <a href="/" className="chat-brand"><span className="chat-dot" />THE PSYCHIC STUDIO</a>
        <a href="/shop" className="chat-back">Back to readings</a>
      </header>

      <main className="chat-shell">
        {stage === 'loading' && <p className="chat-loading">Opening your messages...</p>}

        {stage === 'email' && (
          <section className="chat-card">
            <p className="chat-eyebrow">PRIVATE MESSAGES</p>
            <h1>Talk to the studio</h1>
            <p className="chat-lead">Sign in with your email address to read and reply to your own conversation. Each person has their own private thread, and nobody else can open it.</p>
            <form onSubmit={sendCode} className="chat-form">
              <label htmlFor="chat-email">Your email</label>
              <input id="chat-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
              <button className="chat-primary" disabled={busy}>{busy ? 'Sending...' : 'Email me a code'}</button>
            </form>
            {error && <p className="chat-error" role="alert">{error}</p>}
            <p className="chat-small">We send a free 6-digit code. No password to remember. We reply here, usually within a day.</p>
          </section>
        )}

        {stage === 'code' && (
          <section className="chat-card">
            <p className="chat-eyebrow">ONE MORE STEP</p>
            <h1>Enter your code</h1>
            <p className="chat-lead">We sent a 6-digit code to <strong>{email}</strong>. Enter it below to open your messages.</p>
            <form onSubmit={signIn} className="chat-form">
              <label htmlFor="chat-code">6-digit code</label>
              <input id="chat-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} placeholder="000000" className="chat-code-input" />
              <button className="chat-primary" disabled={busy || code.length !== 6}>{busy ? 'Opening...' : 'Open my messages'}</button>
            </form>
            {error && <p className="chat-error" role="alert">{error}</p>}
            <div className="chat-links">
              <button type="button" onClick={sendCode} disabled={busy || cooldown > 0}>{cooldown > 0 ? `Send a new code in ${cooldown}s` : 'Send a new code'}</button>
              <button type="button" onClick={() => { setStage('email'); setCode(''); setError(''); setNotice(''); }}>Use a different email</button>
            </div>
            {notice && !error && <p className="chat-notice">{notice}</p>}
          </section>
        )}

        {stage === 'chat' && (
          <section className="chat-thread">
            <div className="chat-thread-head">
              <div>
                <p className="chat-eyebrow">PRIVATE CONVERSATION</p>
                <h1>The Psychic Studio</h1>
                <p className="chat-signed">Signed in as {email}</p>
              </div>
              <button className="chat-quiet" onClick={signOut}>Sign out</button>
            </div>

            <div className="chat-messages">
              {messages.length === 0 && (
                <p className="chat-empty">This is the start of your thread. Ask about your reading, your order, or anything you are unsure about. A real person from the studio replies here.</p>
              )}
              {messages.map((message) => (
                <article key={message.id} className={'chat-bubble ' + (message.sender === 'buyer' ? 'mine' : 'theirs')}>
                  <p>{message.body}</p>
                  <time dateTime={new Date(message.created_at).toISOString()}>{message.sender === 'buyer' ? 'You' : 'Studio'} · {when(message.created_at)}</time>
                </article>
              ))}
              <div ref={endRef} />
            </div>

            {blocked ? (
              <p className="chat-blocked">This conversation has been closed by the studio. If you need to reach us, use the contact page.</p>
            ) : (
              <form onSubmit={send} className="chat-composer">
                <label htmlFor="chat-draft">Your message</label>
                <textarea id="chat-draft" rows={3} maxLength={1200} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type your message..." />
                <div className="chat-composer-row">
                  <span className="chat-small">Links and email addresses are not allowed here.</span>
                  <button className="chat-primary chat-send" disabled={busy || !draft.trim()}>{busy ? 'Sending...' : 'Send'}</button>
                </div>
              </form>
            )}
            {error && <p className="chat-error" role="alert">{error}</p>}
          </section>
        )}
      </main>

      <footer className="chat-foot">
        <span>The Psychic Studio</span>
        <span><a href="/privacy-policy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/refund-policy">Refunds</a></span>
      </footer>
    </div>
  );
}
