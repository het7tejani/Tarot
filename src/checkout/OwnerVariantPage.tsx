import React, {useCallback, useEffect, useRef, useState} from 'react';
import './owner-variants.css';

export type Variant = 'a' | 'b' | 'c';

type Order = {
  id: string; product_slug: string; product_title: string; amount_minor: number; currency: string;
  customer_name: string; customer_email?: string; customer_question?: string; customer_dob?: string;
  payment_status: string; fulfilment_status: string; paid_at?: number; due_at?: number;
};
type ThreadOrder = {reference: string; title: string; amountMinor: number; currency: string} | null;
type Thread = {
  id: string; email: string; name: string | null; createdAt: number; lastMessageAt: number | null;
  lastSender: string | null; unread: number; buyerMessages: number; blocked: boolean; preview: string; order: ThreadOrder;
};
type Message = {seq: number; id: string; sender: 'buyer' | 'owner'; body: string; created_at: number};

async function call(path: string, body?: unknown) {
  const response = await fetch('/api/orders-owner/' + path, body === undefined
    ? {method: 'GET'}
    : {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  if (!response.ok) throw new Error(response.status === 401 ? 'Your session expired. Sign in again.' : 'Could not load or save. Try again.');
  return response.status === 204 ? {} : response.json();
}

const when = (value?: number | null) => (value ? new Date(value).toLocaleString(undefined, {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '');
const clock = (value?: number | null) => {
  if (!value) return '';
  const date = new Date(value);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'})
    : date.toLocaleDateString(undefined, {day: 'numeric', month: 'short'});
};
const money = (currency: string, minor: number) => new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {style: 'currency', currency}).format(minor / 100);
const initial = (thread: Thread) => (thread.name || thread.email).trim().charAt(0).toUpperCase();

function Shell({variant, section, onSection, unread, onSignOut, children}: {
  variant: Variant; section: 'orders' | 'messages'; onSection: (next: 'orders' | 'messages') => void;
  unread: number; onSignOut: () => void; children: React.ReactNode;
}) {
  if (variant === 'c') {
    return (
      <div className="ov-shell ov-shell-c">
        <aside className="ov-side">
          <div className="ov-side-brand"><strong>THE PSYCHIC STUDIO</strong><span>Owner workspace</span></div>
          <nav className="ov-side-nav">
            <button className={section === 'messages' ? 'active' : ''} onClick={() => onSection('messages')}>
              <span>Messages</span>{unread > 0 && <span className="ov-nav-badge">{unread}</span>}
            </button>
            <button className={section === 'orders' ? 'active' : ''} onClick={() => onSection('orders')}><span>Orders</span></button>
          </nav>
          <button className="ov-signout" onClick={onSignOut}>Sign out</button>
        </aside>
        <main className={section === 'messages' ? 'ov-content ov-content-bleed' : 'ov-content'}>{children}</main>
      </div>
    );
  }
  return (
    <div className={'ov-shell ov-shell-' + variant}>
      <header className="ov-top">
        <div className="ov-top-brand"><strong>THE PSYCHIC STUDIO</strong><span>Owner workspace</span></div>
        <nav className="ov-nav">
          <button className={section === 'messages' ? 'active' : ''} onClick={() => onSection('messages')}>
            Messages{unread > 0 && <span className="ov-nav-badge">{unread}</span>}
          </button>
          <button className={section === 'orders' ? 'active' : ''} onClick={() => onSection('orders')}>Orders</button>
        </nav>
        <button className="ov-signout" onClick={onSignOut}>Sign out</button>
      </header>
      <main className={section === 'messages' && variant === 'a' ? 'ov-content ov-content-bleed' : 'ov-content'}>{children}</main>
    </div>
  );
}

function ThreadPane({detail, draft, setDraft, onReply, onBlock, busy, onClose}: {
  detail: {thread: Thread; messages: Message[]}; draft: string; setDraft: (value: string) => void;
  onReply: (event: React.FormEvent) => void; onBlock: () => void; busy: boolean; onClose?: () => void;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { endRef.current?.scrollIntoView({block: 'end'}); }, [detail.messages.length]);
  const thread = detail.thread;
  return (
    <section className="ov-thread">
      <header className="ov-thread-head">
        <div>
          <h2>{thread.name || thread.email}</h2>
          <p>{thread.name ? thread.email + ' · ' : ''}Started {when(thread.createdAt)} · {thread.buyerMessages} from the buyer</p>
        </div>
        <div className="ov-thread-actions">
          <button className="ov-ghost" onClick={onBlock} disabled={busy}>{thread.blocked ? 'Unblock' : 'Block'}</button>
          {onClose && <button className="ov-ghost" onClick={onClose}>Close</button>}
        </div>
      </header>
      {thread.order
        ? <p className="ov-order-chip"><strong>Paid order #{thread.order.reference}</strong><span>{thread.order.title} · {money(thread.order.currency, thread.order.amountMinor)}</span></p>
        : <p className="ov-order-chip"><span>No paid order with this email address.</span></p>}
      <div className="ov-thread-body">
        {detail.messages.length === 0 && <p className="ov-hint">This thread has no messages yet.</p>}
        {detail.messages.map((message) => (
          <div key={message.id} className={'ov-bubble ' + (message.sender === 'owner' ? 'owner' : 'buyer')}>
            <p>{message.body}</p>
            <time>{message.sender === 'owner' ? 'You' : 'Buyer'} · {when(message.created_at)}</time>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {thread.blocked
        ? <p className="ov-hint">This buyer cannot send new messages. Unblock to reopen the thread.</p>
        : (
          <form className="ov-composer" onSubmit={onReply}>
            <textarea rows={2} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write your reply..." aria-label="Your reply" />
            <div className="ov-composer-foot">
              <span>Links are allowed here. The buyer sees this in their own thread.</span>
              <button className="ov-send" disabled={busy || !draft.trim()}>{busy ? 'Sending...' : 'Send'}</button>
            </div>
          </form>
        )}
    </section>
  );
}

function MessagesView({variant, onUnread}: {variant: Variant; onUnread?: (count: number) => void}) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState('');
  const [detail, setDetail] = useState<{thread: Thread; messages: Message[]} | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const unreadBefore = useRef(0);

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
    loadThreads(false).catch((problem) => setError((problem as Error).message));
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

  async function open(id: string) {
    setActive(id);
    setError('');
    try { await loadThread(id); await loadThreads(false); } catch (problem) { setError((problem as Error).message); }
  }
  async function reply(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !active) return;
    setBusy(true); setError('');
    try { await call('chat-reply', {id: active, text}); setDraft(''); await loadThread(active); await loadThreads(false); }
    catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }
  async function toggleBlock() {
    if (!active || !detail) return;
    setBusy(true); setError('');
    try { await call('chat-block', {id: active, blocked: !detail.thread.blocked}); await loadThread(active); await loadThreads(false); }
    catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }

  const needle = query.trim().toLowerCase();
  const visible = threads.filter((thread) => !needle || (thread.name || '').toLowerCase().includes(needle) || thread.email.toLowerCase().includes(needle) || (thread.preview || '').toLowerCase().includes(needle));
  const waiting = threads.filter((thread) => thread.unread > 0).length;
  const alert = error && <p className="ov-alert" role="alert">{error}</p>;

  if (variant === 'b') {
    return (
      <div className="ov-b">
        {alert}
        <div className="ov-b-bar">
          <input placeholder="Search buyers" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search buyers" />
          <span className="ov-b-count">{waiting} waiting · {threads.length} conversation{threads.length === 1 ? '' : 's'}</span>
        </div>
        <table className="ov-table">
          <thead><tr><th>Buyer</th><th>Paid order</th><th>Last message</th><th>Waiting</th><th>Updated</th></tr></thead>
          <tbody>
            {visible.length === 0 && <tr><td colSpan={5} className="ov-muted">No conversations yet. When someone writes from the website chat, their thread appears here.</td></tr>}
            {visible.map((thread) => (
              <tr key={thread.id} className={thread.unread ? 'unread' : ''} onClick={() => open(thread.id)}>
                <td><strong>{thread.name || thread.email}</strong>{thread.name && <small>{thread.email}</small>}</td>
                <td>{thread.order ? <span>#{thread.order.reference}<small>{thread.order.title}</small></span> : <span className="ov-muted">No paid order</span>}</td>
                <td className="ov-cell-preview">{thread.preview || 'No messages yet'}</td>
                <td>{thread.unread > 0 ? <span className="ov-badge">{thread.unread}</span> : <span className="ov-muted">—</span>}</td>
                <td className="ov-muted">{clock(thread.lastMessageAt || thread.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {detail && (
          <div className="ov-drawer-wrap" onClick={(event) => { if (event.target === event.currentTarget) setDetail(null); }}>
            <aside className="ov-drawer">
              <ThreadPane detail={detail} draft={draft} setDraft={setDraft} onReply={reply} onBlock={toggleBlock} busy={busy} onClose={() => setDetail(null)} />
            </aside>
          </div>
        )}
        {toast && <button className="ov-toast" onClick={() => { const first = threads.find((thread) => thread.unread > 0); if (first) open(first.id); }}>{toast}<span>Open</span></button>}
      </div>
    );
  }

  return (
    <div className={'ov-split' + (variant === 'c' ? ' ov-split-c' : '') + (detail ? ' thread-open' : '')}>
      <aside className="ov-list">
        <div className="ov-list-search"><input placeholder="Search buyers" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search buyers" /></div>
        <div className="ov-list-head"><strong>Conversations</strong><span>{waiting} waiting</span></div>
        <div className="ov-list-scroll">
          {visible.length === 0 && <p className="ov-hint">No conversations yet. When someone writes from the website chat, their thread appears here.</p>}
          {visible.map((thread) => (
            <button key={thread.id} className={'ov-row' + (thread.id === active ? ' active' : '') + (thread.unread ? ' unread' : '')} onClick={() => open(thread.id)}>
              <span className="ov-avatar">{initial(thread)}</span>
              <span className="ov-row-body">
                <span className="ov-row-top"><strong>{thread.name || thread.email}</strong><time>{clock(thread.lastMessageAt || thread.createdAt)}</time></span>
                <span className="ov-row-bottom"><span className="ov-row-preview">{thread.preview || 'No messages yet'}</span>{thread.unread > 0 && <span className="ov-badge">{thread.unread}</span>}</span>
              </span>
            </button>
          ))}
        </div>
      </aside>
      {alert}
      {detail
        ? <ThreadPane detail={detail} draft={draft} setDraft={setDraft} onReply={reply} onBlock={toggleBlock} busy={busy} onClose={() => setDetail(null)} />
        : <div className="ov-empty"><h2>No conversation open</h2><p>Pick a buyer on the left to read the thread and reply.</p></div>}
      {toast && <button className="ov-toast" onClick={() => { const first = threads.find((thread) => thread.unread > 0); if (first) open(first.id); }}>{toast}<span>Open</span></button>}
    </div>
  );
}

function OrdersView() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await call('orders');
    setOrders((data.orders || []) as Order[]);
  }, []);
  useEffect(() => { load().catch((problem) => setError((problem as Error).message)); }, [load]);

  async function run(work: () => Promise<void>) {
    setBusy(true); setError('');
    try { await work(); } catch (problem) { setError((problem as Error).message); } finally { setBusy(false); }
  }
  const needle = search.trim().toLowerCase();
  const visible = orders.filter((order) => !needle || (order.id + ' ' + order.customer_name + ' ' + order.product_title).toLowerCase().includes(needle));

  return (
    <div className="ov-orders">
      <section className="ov-orders-list">
        <input placeholder="Find an order" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Find an order" />
        {visible.map((order) => (
          <button key={order.id} className={'ov-order-row' + (selected?.id === order.id ? ' active' : '')} onClick={() => setSelected(order)}>
            <span><strong>{order.customer_name}</strong><small>{order.product_title}</small></span>
            <span><small>{order.currency} {(order.amount_minor / 100).toFixed(2)}</small><small>{order.payment_status === 'paid' ? order.fulfilment_status : 'awaiting payment'}</small></span>
          </button>
        ))}
        {visible.length === 0 && <p className="ov-hint" style={{padding: '16px'}}>No orders to show.</p>}
      </section>
      {selected ? (
        <article className="ov-order-card">
          {error && <p className="ov-alert" role="alert">{error}</p>}
          <h2>{selected.product_title}</h2>
          <p className="ov-hint" style={{padding: 0}}>#{selected.id.slice(0, 8)} · {selected.currency} {(selected.amount_minor / 100).toFixed(2)}</p>
          <div className="ov-facts">
            <div><span>Customer</span><strong>{selected.customer_name}</strong><small>{selected.customer_email}</small>{selected.customer_dob && <small>Born {selected.customer_dob}</small>}</div>
            <div><span>Payment</span><strong>{selected.payment_status}</strong><small>{selected.paid_at ? 'Verified ' + when(selected.paid_at) : 'Do not begin work yet'}</small></div>
            <div><span>Delivery target</span><strong>{selected.due_at ? when(selected.due_at) : 'After payment'}</strong><small>24 hours, maximum 72</small></div>
          </div>
          <blockquote>{selected.customer_question || 'No question recorded.'}</blockquote>
          {selected.payment_status === 'paid' ? (
            <>
              <p className="ov-hint" style={{padding: 0}}>Prepare the PDF yourself and email it. This workspace does not send the reading.</p>
              {selected.fulfilment_status === 'new' && (
                <button className="ov-primary" disabled={busy} onClick={() => run(async () => { await call('orders', {id: selected.id, status: 'in_progress'}); await load(); setSelected({...selected, fulfilment_status: 'in_progress'}); })}>Start this reading</button>
              )}
              {['new', 'in_progress'].includes(selected.fulfilment_status) && (
                <form onSubmit={(event) => {
                  event.preventDefault();
                  const data = new FormData(event.currentTarget);
                  run(async () => {
                    await call('manual-complete', {id: selected.id, recipient: data.get('recipient'), confirmSent: data.get('sent') === 'on'});
                    await load();
                    setSelected({...selected, fulfilment_status: 'completed'});
                  });
                }}>
                  <label className="ov-confirm">Type the recipient email after sending the PDF
                    <input name="recipient" type="email" required defaultValue={selected.customer_email} />
                  </label>
                  <label className="ov-check"><input name="sent" type="checkbox" required /><span>I sent the correct finished PDF to this customer. This only records my confirmation.</span></label>
                  <button className="ov-primary" disabled={busy}>Record as manually sent</button>
                </form>
              )}
              {selected.fulfilment_status === 'completed' && <p className="ov-hint" style={{padding: 0}}>Recorded as emailed by you.</p>}
            </>
          ) : <p className="ov-hint" style={{padding: 0}}>Work is locked until payment is verified.</p>}
        </article>
      ) : (
        <article className="ov-order-card"><h2>Choose an order</h2><p className="ov-hint" style={{padding: 0}}>The customer's details, payment and question appear here.</p></article>
      )}
    </div>
  );
}

export default function OwnerVariantPage({variant}: {variant: Variant}) {
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [section, setSection] = useState<'orders' | 'messages'>('messages');
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    call('session').then(() => setAuthed(true)).catch(() => {}).finally(() => setChecked(true));
  }, []);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try { await call('session', {action: 'login', password}); setPassword(''); setAuthed(true); }
    catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }
  async function signOut() {
    try { await call('session', {action: 'logout'}); } catch { /* ignore */ }
    setAuthed(false);
  }

  if (!checked) return <div className="ov-shell"><div className="ov-login"><h1>Loading</h1></div></div>;

  if (!authed) {
    return (
      <div className="ov-shell">
        <div className="ov-login">
          <h1>Owner sign in</h1>
          <p>Private workspace for orders and buyer messages.</p>
          {error && <p className="ov-alert" role="alert">{error}</p>}
          <form onSubmit={signIn}>
            <label htmlFor="ov-password">Password</label>
            <input id="ov-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <Shell variant={variant} section={section} onSection={setSection} unread={unread} onSignOut={signOut}>
      {section === 'messages' ? <MessagesView variant={variant} onUnread={setUnread} /> : <OrdersView />}
    </Shell>
  );
}
