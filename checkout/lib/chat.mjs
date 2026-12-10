import {createHash, createHmac, randomBytes, timingSafeEqual} from 'node:crypto';
import {CheckoutError} from './payment.mjs';
import {allowKey} from './rate-limit.mjs';
import {sendEmail} from './email.mjs';

// Buyer <-> studio chat. One thread per verified email address.
// The buyer's page polls; nothing here sends a message on its own.
export const CODE_TTL_MS = 10 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_BODY = 1200;
const MAX_OWNER_BODY = 4000;
const ALERT_GAP_MS = 10 * 60 * 1000;
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS chat_threads(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT,created_at INTEGER NOT NULL,last_message_at INTEGER,last_sender TEXT,unread_for_owner INTEGER NOT NULL DEFAULT 0,unread_for_buyer INTEGER NOT NULL DEFAULT 0,buyer_messages INTEGER NOT NULL DEFAULT 0,blocked INTEGER NOT NULL DEFAULT 0,owner_alert_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS chat_messages(seq INTEGER PRIMARY KEY AUTOINCREMENT,id TEXT NOT NULL UNIQUE,thread_id TEXT NOT NULL,created_at INTEGER NOT NULL,sender TEXT NOT NULL CHECK(sender IN('buyer','owner')),body TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS chat_messages_thread ON chat_messages(thread_id,seq)`,
  `CREATE TABLE IF NOT EXISTS request_limits(key_hash TEXT PRIMARY KEY,window_start INTEGER NOT NULL,hits INTEGER NOT NULL,expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS request_limits_expiry ON request_limits(expires_at)`,
  `CREATE TABLE IF NOT EXISTS chat_codes(email_hash TEXT PRIMARY KEY,email TEXT NOT NULL,code_hash TEXT NOT NULL,expires_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS chat_sessions(token_hash TEXT PRIMARY KEY,thread_id TEXT NOT NULL,email TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0)`,
];
const schemaReady = new WeakSet();

export function chatDb(env) {
  if (!env || !env.ORDER_DB || typeof env.ORDER_DB.prepare !== 'function') throw new CheckoutError('chat_unavailable');
  return env.ORDER_DB;
}

// Idempotent table setup, so a fresh preview database works without a manual migration step.
export async function ensureChatSchema(db) {
  if (schemaReady.has(db)) return;
  for (const statement of SCHEMA) await db.prepare(statement).run();
  schemaReady.add(db);
}

function secret(env) {
  if (typeof env.CHAT_SESSION_SECRET !== 'string' || env.CHAT_SESSION_SECRET.length < 32) throw new CheckoutError('chat_unavailable');
  return env.CHAT_SESSION_SECRET;
}

export function normaliseEmail(value) {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length < 5 || email.length > 254) return null;
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) return null;
  return email;
}

const hmac = (env, value) => createHmac('sha256', secret(env)).update(value).digest('hex');
export const emailKey = (env, email) => hmac(env, 'email\0' + email);
const codeKey = (env, email, code) => hmac(env, 'code\0' + email + '\0' + code);
const tokenKey = (env, token) => createHash('sha256').update(token).digest('hex');

function sameHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !a.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export function cleanBuyerMessage(text) {
  if (typeof text !== 'string') throw new CheckoutError('invalid_input');
  const body = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r\n/g, '\n').trim();
  if (body.length < 1 || body.length > MAX_BODY) throw new CheckoutError('invalid_input');
  if (/https?:\/\/|www\.|@/i.test(body)) throw new CheckoutError('invalid_input');
  if (/\b[a-z0-9-]{1,63}\.(?:com|net|org|in|io|co|ru|xyz|info|me|site|online|shop|store|link|app|dev|uk|us|ca|au|biz|live|top)\b/i.test(body)) throw new CheckoutError('invalid_input');
  return body;
}

export function cleanOwnerMessage(text) {
  if (typeof text !== 'string') throw new CheckoutError('invalid_input');
  const body = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\r\n/g, '\n').trim();
  if (body.length < 1 || body.length > MAX_OWNER_BODY) throw new CheckoutError('invalid_input');
  return body;
}

// ---- buyer sign-in -------------------------------------------------------

export async function requestCode(env, {email, ip, now = Date.now()}) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const address = normaliseEmail(email);
  if (!address) throw new CheckoutError('invalid_input');
  const caps = [
    ['chat-code-ip', ip, 5, 600000],
    ['chat-code-email', address, 3, 3600000],
    ['chat-code-email-day', address, 10, 86400000],
    ['chat-code-shop-day', 'shop', 300, 86400000],
  ];
  for (const [scope, id, max, window] of caps) {
    if (!id || typeof id !== 'string') throw new CheckoutError('chat_unavailable');
    if (!await allowKey(env, scope, id, max, now, window)) throw new CheckoutError('try_later');
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  await db.prepare('DELETE FROM chat_codes WHERE expires_at<?').bind(now).run();
  await db.prepare('INSERT INTO chat_codes(email_hash,email,code_hash,expires_at,attempts,created_at) VALUES(?,?,?,?,0,?) ON CONFLICT(email_hash) DO UPDATE SET email=excluded.email,code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,created_at=excluded.created_at')
    .bind(emailKey(env, address), address, codeKey(env, address, code), now + CODE_TTL_MS, now).run();
  await sendEmail(env, {
    to: address,
    subject: 'Your sign-in code for The Psychic Studio',
    text: `Your sign-in code is ${code}.\n\nIt works for 10 minutes and can be used once. If you did not ask for this code, you can ignore this email.\n\nThe Psychic Studio\nhttps://thepsychicstudio.com/messages`,
  });
  return {ok: true};
}

export async function verifyCode(env, {email, code, ip, now = Date.now()}) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const address = normaliseEmail(email);
  if (!address || typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) throw new CheckoutError('invalid_input');
  if (!await allowKey(env, 'chat-verify-ip', ip, 12, now, 600000)) throw new CheckoutError('try_later');
  const row = await db.prepare('SELECT email_hash,code_hash,expires_at,attempts FROM chat_codes WHERE email_hash=?').bind(emailKey(env, address)).first();
  if (!row || row.expires_at < now || row.attempts >= 5) throw new CheckoutError('invalid_code');
  if (!sameHex(row.code_hash, codeKey(env, address, code.trim()))) {
    await db.prepare('UPDATE chat_codes SET attempts=attempts+1 WHERE email_hash=?').bind(row.email_hash).run();
    throw new CheckoutError('invalid_code');
  }
  await db.prepare('DELETE FROM chat_codes WHERE email_hash=?').bind(row.email_hash).run();
  const thread = await ensureThread(db, address, now);
  const token = randomBytes(32).toString('base64url');
  await db.prepare('DELETE FROM chat_sessions WHERE expires_at<?').bind(now).run();
  await db.prepare('INSERT INTO chat_sessions(token_hash,thread_id,email,created_at,expires_at,revoked) VALUES(?,?,?,?,?,0)')
    .bind(tokenKey(env, token), thread.id, address, now, now + SESSION_TTL_MS).run();
  return {token, thread, email: address};
}

export async function ensureThread(db, email, now = Date.now()) {
  const id = 'ct_' + randomBytes(12).toString('hex');
  await db.prepare('INSERT INTO chat_threads(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING').bind(id, email, now).run();
  const row = await db.prepare('SELECT * FROM chat_threads WHERE email=?').bind(email).first();
  if (!row) throw new CheckoutError('chat_unavailable');
  return row;
}

export const CHAT_COOKIE = 'studio_chat';
export function sessionCookie(token) {
  return `${CHAT_COOKIE}=${token}; HttpOnly; Secure; Path=/api/chat; SameSite=Strict; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}
export const clearedSessionCookie = `${CHAT_COOKIE}=; HttpOnly; Secure; Path=/api/chat; SameSite=Strict; Max-Age=0`;

function cookieToken(request) {
  return (request.headers.get('Cookie') || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(CHAT_COOKIE + '='))?.slice(CHAT_COOKIE.length + 1) || '';
}

export async function currentSession(request, env, now = Date.now()) {
  const db = chatDb(env);
  const raw = cookieToken(request);
  if (!raw || raw.length > 200) throw new CheckoutError('unauthorized');
  const row = await db.prepare('SELECT token_hash,thread_id,email,expires_at,revoked FROM chat_sessions WHERE token_hash=?').bind(tokenKey(env, raw)).first();
  if (!row || row.revoked || row.expires_at < now) throw new CheckoutError('unauthorized');
  return {threadId: row.thread_id, email: row.email};
}

export async function revokeSession(request, env) {
  const db = chatDb(env);
  const raw = cookieToken(request);
  if (raw) await db.prepare('UPDATE chat_sessions SET revoked=1 WHERE token_hash=?').bind(tokenKey(env, raw)).run();
}

// ---- buyer side ----------------------------------------------------------

export async function buyerMessages(env, session, after = 0, now = Date.now()) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const thread = await db.prepare('SELECT id,email,blocked,unread_for_buyer FROM chat_threads WHERE id=?').bind(session.threadId).first();
  if (!thread) throw new CheckoutError('unauthorized');
  const rows = await db.prepare('SELECT seq,id,sender,body,created_at FROM chat_messages WHERE thread_id=? AND seq>? ORDER BY seq ASC LIMIT 200').bind(session.threadId, Number.isSafeInteger(after) && after > 0 ? after : 0).all();
  if (thread.unread_for_buyer > 0) await db.prepare('UPDATE chat_threads SET unread_for_buyer=0 WHERE id=?').bind(session.threadId).run();
  return {thread: {id: thread.id, email: thread.email, blocked: !!thread.blocked}, messages: rows.results || [], now};
}

export async function sendBuyerMessage(env, session, text, now = Date.now()) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const body = cleanBuyerMessage(text);
  const thread = await db.prepare('SELECT id,email,name,blocked,buyer_messages,owner_alert_at FROM chat_threads WHERE id=?').bind(session.threadId).first();
  if (!thread) throw new CheckoutError('unauthorized');
  if (thread.blocked) throw new CheckoutError('forbidden');
  if (!await allowKey(env, 'chat-send-session', session.threadId, 20, now, 3600000)) throw new CheckoutError('try_later');
  if (!await allowKey(env, 'chat-send-thread-day', session.threadId, 60, now, 86400000)) throw new CheckoutError('try_later');
  const id = 'cm_' + randomBytes(12).toString('hex');
  await db.batch([
    db.prepare('INSERT INTO chat_messages(id,thread_id,created_at,sender,body) VALUES(?,?,?,?,?)').bind(id, thread.id, now, 'buyer', body),
    db.prepare('UPDATE chat_threads SET last_message_at=?,last_sender=?,unread_for_owner=unread_for_owner+1,buyer_messages=buyer_messages+1 WHERE id=?').bind(now, 'buyer', thread.id),
  ]);
  const row = await db.prepare('SELECT seq,id,sender,body,created_at FROM chat_messages WHERE id=?').bind(id).first();
  return {message: row, thread};
}

// ---- owner side ----------------------------------------------------------

async function orderFor(db, email) {
  try {
    const row = await db.prepare("SELECT id,product_title,amount_minor,currency,payment_status,created_at FROM orders WHERE lower(customer_email)=? AND payment_status='paid' ORDER BY created_at DESC LIMIT 1").bind(email).first();
    return row ? {reference: String(row.id).slice(0, 8).toUpperCase(), title: row.product_title, amountMinor: row.amount_minor, currency: row.currency, paidAt: row.created_at} : null;
  } catch {
    return null;
  }
}

export async function ownerThreads(env) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const rows = await db.prepare('SELECT t.id,t.email,t.name,t.created_at,t.last_message_at,t.last_sender,t.unread_for_owner,t.buyer_messages,t.blocked,(SELECT body FROM chat_messages m WHERE m.thread_id=t.id ORDER BY m.seq DESC LIMIT 1) AS preview FROM chat_threads t ORDER BY COALESCE(t.last_message_at,t.created_at) DESC LIMIT 100').all();
  const threads = [];
  for (const row of rows.results || []) {
    threads.push({id: row.id, email: row.email, name: row.name, createdAt: row.created_at, lastMessageAt: row.last_message_at, lastSender: row.last_sender, unread: row.unread_for_owner, buyerMessages: row.buyer_messages, blocked: !!row.blocked, preview: String(row.preview || '').slice(0, 140), order: await orderFor(db, row.email)});
  }
  return {threads, unreadTotal: threads.reduce((total, thread) => total + thread.unread, 0)};
}

export async function ownerThread(env, threadId, now = Date.now()) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  if (typeof threadId !== 'string' || !/^ct_[a-f0-9]{24}$/.test(threadId)) throw new CheckoutError('invalid_input');
  const thread = await db.prepare('SELECT id,email,name,created_at,last_message_at,last_sender,unread_for_owner,buyer_messages,blocked FROM chat_threads WHERE id=?').bind(threadId).first();
  if (!thread) throw new CheckoutError('not_found');
  const rows = await db.prepare('SELECT seq,id,sender,body,created_at FROM chat_messages WHERE thread_id=? ORDER BY seq ASC LIMIT 500').bind(threadId).all();
  if (thread.unread_for_owner > 0) await db.prepare('UPDATE chat_threads SET unread_for_owner=0 WHERE id=?').bind(threadId).run();
  return {thread: {...thread, blocked: !!thread.blocked, unread: 0, order: await orderFor(db, thread.email)}, messages: rows.results || [], now};
}

export async function ownerReply(env, threadId, text, now = Date.now()) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  const body = cleanOwnerMessage(text);
  if (typeof threadId !== 'string' || !/^ct_[a-f0-9]{24}$/.test(threadId)) throw new CheckoutError('invalid_input');
  const thread = await db.prepare('SELECT id,blocked FROM chat_threads WHERE id=?').bind(threadId).first();
  if (!thread) throw new CheckoutError('not_found');
  const id = 'cm_' + randomBytes(12).toString('hex');
  await db.batch([
    db.prepare('INSERT INTO chat_messages(id,thread_id,created_at,sender,body) VALUES(?,?,?,?,?)').bind(id, threadId, now, 'owner', body),
    db.prepare('UPDATE chat_threads SET last_message_at=?,last_sender=?,unread_for_buyer=unread_for_buyer+1,unread_for_owner=0 WHERE id=?').bind(now, 'owner', threadId),
  ]);
  return {message: await db.prepare('SELECT seq,id,sender,body,created_at FROM chat_messages WHERE id=?').bind(id).first()};
}

export async function ownerSetBlocked(env, threadId, blocked) {
  const db = chatDb(env);
  await ensureChatSchema(db);
  if (typeof threadId !== 'string' || !/^ct_[a-f0-9]{24}$/.test(threadId)) throw new CheckoutError('invalid_input');
  await db.prepare('UPDATE chat_threads SET blocked=? WHERE id=?').bind(blocked ? 1 : 0, threadId).run();
  return {blocked: !!blocked};
}

// One throttled alert per thread, so a burst of messages cannot flood the owner's inbox.
export async function alertOwner(env, thread, firstMessage, now = Date.now()) {
  const db = chatDb(env);
  if (thread.owner_alert_at && now - thread.owner_alert_at < ALERT_GAP_MS) return {sent: false, reason: 'throttled'};
  const to = typeof env.ORDER_ALERT_TO === 'string' ? env.ORDER_ALERT_TO : '';
  if (!to) return {sent: false, reason: 'not_configured'};
  const preview = String(firstMessage || '').replace(/\s+/g, ' ').slice(0, 220);
  try {
    await sendEmail(env, {
      to,
      subject: `New chat message from ${thread.name || thread.email}`,
      text: `A buyer sent a message on the website chat.\n\nFrom: ${thread.email}\nMessage: ${preview}\n\nOpen the Messages tab in the orders panel to reply:\nhttps://thepsychicstudio.com/orders\n\nThe Psychic Studio`,
    });
  } catch (error) {
    return {sent: false, reason: error instanceof CheckoutError ? error.code : 'send_failed'};
  }
  await db.prepare('UPDATE chat_threads SET owner_alert_at=? WHERE id=?').bind(now, thread.id).run();
  return {sent: true};
}
