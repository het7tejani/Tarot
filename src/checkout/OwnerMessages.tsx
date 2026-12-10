import React, {useCallback, useEffect, useRef, useState} from 'react';

type Order = {reference: string; title: string; amountMinor: number; currency: string} | null;
type Thread = {id: string; email: string; name: string | null; createdAt: number; lastMessageAt: number | null; lastSender: string | null; unread: number; buyerMessages: number; blocked: boolean; preview: string; order: Order};
type Message = {seq: number; id: string; sender: 'buyer' | 'owner'; body: string; created_at: number};

async function call(path: string, body?: unknown) {
  const response = await fetch('/api/orders-owner/' + path, body === undefined ? {method: 'GET'} : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  if (!response.ok) throw new Error(response.status === 401 ? 'Your session expired. Sign in again.' : 'Could not load or update messages.');
  return response.status === 204 ? {} : response.json();
}

const when = (value: number | null) => (value ? new Date(value).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '');
const money = (order: NonNullable<Order>) => new Intl.NumberFormat(order.currency === 'INR' ? 'en-IN' : 'en-US', {style: 'currency', currency: order.currency}).format(order.amountMinor / 100);

export default function OwnerMessages({onUnread}: {onUnread?: (count: number) => void}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState('');
  const [detail, setDetail] = useState<{thread: Thread; messages: Message[]} | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const unreadBefore = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = useCallback(async (announce: boolean) => {
    const data = await call('chat-threads');
    const list = (data.threads || []) as Thread[];
    setThreads(list);
    const total = Number(data.unreadTotal || 0);
    onUnread?.(total);
    if (announce && total > unreadBefore.current) {
      const latest = list.find((thread) => thread.unread > 0);
      if (latest) setToast('New message from ' + (latest.name || latest.email));
    }
    unreadBefore.current = total;
  }, [onUnread]);

  const loadThread = useCallback(async (id: string) => {
    if (!id) return;
    const data = await call('chat-thread?id=' + encodeURIComponent(id));
    setDetail({thread: data.thread as Thread, messages: (data.messages || []) as Message[]});
  }, []);

  useEffect(() => {
    loadThreads(false).catch((problem) => setError(problem.message));
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      loadThreads(true).catch(() => {});
      if (active) loadThread(active).catch(() => {});
    }, 8000);
    return () => window.clearInterval(timer);
  }, [loadThreads, loadThread, active]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 7000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => { endRef.current?.scrollIntoView({block: 'end'}); }, [detail?.messages.length]);

  async function open(id: string) {
    setActive(id);
    setError('');
    try {
      await loadThread(id);
      await loadThreads(false);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  async function reply(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !active) return;
    setBusy(true);
    setError('');
    try {
      await call('chat-reply', {id: active, text});
      setDraft('');
      await loadThread(active);
      await loadThreads(false);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock() {
    if (!active || !detail) return;
    setBusy(true);
    setError('');
    try {
      await call('chat-block', {id: active, blocked: !detail.thread.blocked});
      await loadThread(active);
      await loadThreads(false);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="om-wrap">
      {toast && <button className="om-toast" onClick={() => { const first = threads.find((thread) => thread.unread > 0); if (first) open(first.id); }}>{toast}<span>Open</span></button>}
      {error && <p role="alert" className="cms-alert">{error}</p>}
      <div className="cms-columns">
        <section className="cms-queue">
          <div className="om-list-head"><strong>Conversations</strong><span>{threads.filter((thread) => thread.unread > 0).length} waiting</span></div>
          {threads.length === 0 && <p className="cms-hint">No buyer messages yet. When someone writes from the website chat, their thread appears here.</p>}
          {threads.map((thread) => (
            <button key={thread.id} className={'om-thread ' + (thread.id === active ? 'active' : '') + (thread.unread ? ' unread' : '')} onClick={() => open(thread.id)}>
              <span className="om-thread-top"><strong>{thread.name || thread.email}</strong>{thread.unread > 0 && <span className="om-badge">{thread.unread}</span>}</span>
              {thread.name && <span className="om-thread-mail">{thread.email}</span>}
              <span className="om-thread-preview">{thread.preview || 'No messages yet'}</span>
              <span className="om-thread-meta">{thread.lastSender === 'owner' ? 'You replied' : 'Buyer'} · {when(thread.lastMessageAt || thread.createdAt)}{thread.blocked ? ' · blocked' : ''}</span>
            </button>
          ))}
        </section>

        {detail ? (
          <article className="cms-detail om-detail">
            <div className="cms-detail-top"><span>{detail.thread.email}</span><span className="cms-status">{detail.thread.blocked ? 'blocked' : 'open'}</span></div>
            <div className="om-detail-head">
              <div>
                <h2>{detail.thread.name || 'Website chat'}</h2>
                <p className="om-detail-meta">Started {when(detail.thread.createdAt)} · {detail.thread.buyerMessages} message{detail.thread.buyerMessages === 1 ? '' : 's'} from the buyer</p>
              </div>
              <button className="cms-button secondary" onClick={toggleBlock} disabled={busy}>{detail.thread.blocked ? 'Unblock buyer' : 'Block buyer'}</button>
            </div>
            {detail.thread.order ? (
              <div className="om-order"><span>Paid order</span><strong>#{detail.thread.order.reference} · {detail.thread.order.title}</strong><small>{money(detail.thread.order)}</small></div>
            ) : <p className="cms-hint">No paid order with this email address.</p>}
            <div className="om-messages">
              {detail.messages.length === 0 && <p className="cms-hint">This thread has no messages yet.</p>}
              {detail.messages.map((message) => (
                <div key={message.id} className={'om-bubble ' + (message.sender === 'owner' ? 'owner' : 'buyer')}>
                  <p>{message.body}</p>
                  <time>{message.sender === 'owner' ? 'You' : 'Buyer'} · {when(message.created_at)}</time>
                </div>
              ))}
              <div ref={endRef} />
            </div>
            {detail.thread.blocked ? (
              <p className="cms-hint">This buyer cannot send new messages. Unblock to reopen the thread.</p>
            ) : (
              <form className="om-reply" onSubmit={reply}>
                <label htmlFor="om-reply-text">Your reply</label>
                <textarea id="om-reply-text" rows={3} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write your reply to the buyer..." />
                <button className="cms-button full" disabled={busy || !draft.trim()}>{busy ? 'Sending...' : 'Send reply'}</button>
              </form>
            )}
          </article>
        ) : (
          <article className="cms-detail cms-empty"><h2>Choose a conversation</h2><p>Pick a buyer on the left to read the thread and reply.</p></article>
        )}
      </div>
    </div>
  );
}
