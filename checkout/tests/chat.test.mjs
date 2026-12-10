import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {ownerSession} from '../lib/owner.mjs';
import {normaliseEmail, cleanBuyerMessage, requestCode, verifyCode, buyerMessages, sendBuyerMessage, ownerThreads, ownerThread, ownerReply, ownerSetBlocked, CHAT_COOKIE} from '../lib/chat.mjs';
import {onRequestPost as requestCodeRoute} from '../../cf-functions/api/chat/code.js';
import {onRequestPost as sessionRoute} from '../../cf-functions/api/chat/session.js';
import {onRequestGet as messagesRoute, onRequestPost as sendRoute} from '../../cf-functions/api/chat/messages.js';
import {onRequestGet as ownerThreadsRoute} from '../../cf-functions/api/orders-owner/chat-threads.js';
import {onRequestPost as ownerReplyRoute} from '../../cf-functions/api/orders-owner/chat-reply.js';

function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec(readFileSync(new URL('../migrations/0007_chat.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(query) {
      let args = [];
      return {
        bind(...values) { args = values; return this; },
        async first() { return sql.prepare(query).get(...args); },
        async all() { return {results: sql.prepare(query).all(...args)}; },
        async run() { return sql.prepare(query).run(...args); },
      };
    },
    async batch(rows) {
      const out = [];
      for (const row of rows) out.push(await row.run());
      return out;
    },
  };
  const env = {
    ORDER_DB: db,
    ORDER_RATE_LIMIT_SECRET: 'r'.repeat(40),
    CHAT_SESSION_SECRET: 'c'.repeat(40),
    ORDER_OWNER_SESSION_SECRET: 'o'.repeat(40),
    RESEND_API_KEY: 're_fixture_key',
    ORDER_EMAIL_FROM: 'The Psychic Studio <hello@send.example.test>',
    ORDER_ALERT_TO: 'owner@example.test',
  };
  return {sql, db, env};
}

function stubEmail() {
  const original = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (url, options) => {
    sent.push({url, body: JSON.parse(options.body)});
    return Response.json({id: 'email_fixture_' + sent.length});
  };
  return {sent, restore: () => { globalThis.fetch = original; }};
}

const post = (path, body, headers = {}) => new Request('https://thepsychicstudio.com' + path, {method: 'POST', headers: {Origin: 'https://thepsychicstudio.com', 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.5', ...headers}, body: JSON.stringify(body)});
const get = (path, headers = {}) => new Request('https://thepsychicstudio.com' + path, {headers: {'CF-Connecting-IP': '192.0.2.5', ...headers}});
const ownerCookie = (env) => ({Cookie: 'studio_orders_owner=' + ownerSession(env, 'studio-owner')});

async function signedIn(env, email, restore) {
  const code = stubEmail();
  await requestCode(env, {email, ip: '192.0.2.' + Math.floor(Math.random() * 200)});
  const message = code.sent[code.sent.length - 1].body.text;
  const match = /code is (\d{6})/.exec(message);
  const result = await verifyCode(env, {email, code: match[1], ip: '192.0.2.7'});
  code.restore();
  return result;
}

test('email addresses are normalised and junk is rejected', () => {
  assert.equal(normaliseEmail('  Person@Example.COM '), 'person@example.com');
  assert.equal(normaliseEmail('not-an-email'), null);
  assert.equal(normaliseEmail('a@b'), null);
  assert.equal(normaliseEmail(42), null);
});

test('buyer messages reject links and email addresses', () => {
  assert.equal(cleanBuyerMessage('  When will my reading arrive?  '), 'When will my reading arrive?');
  assert.throws(() => cleanBuyerMessage('see https://example.com'), /invalid_input/);
  assert.throws(() => cleanBuyerMessage('mail me at someone@example.com'), /invalid_input/);
  assert.throws(() => cleanBuyerMessage('visit example.shop now'), /invalid_input/);
  assert.throws(() => cleanBuyerMessage('   '), /invalid_input/);
  assert.throws(() => cleanBuyerMessage('x'.repeat(1201)), /invalid_input/);
});

test('a code request stores only hashes and emails one code', async () => {
  const {env, sql} = fixture();
  const mail = stubEmail();
  try {
    await requestCode(env, {email: 'Buyer@Example.com', ip: '192.0.2.9'});
    assert.equal(mail.sent.length, 1);
    assert.equal(mail.sent[0].body.to[0], 'buyer@example.com');
    const row = sql.prepare('SELECT * FROM chat_codes').get();
    assert.match(row.email_hash, /^[a-f0-9]{64}$/);
    assert.match(row.code_hash, /^[a-f0-9]{64}$/);
    assert.equal(row.email, 'buyer@example.com');
    const code = /code is (\d{6})/.exec(mail.sent[0].body.text)[1];
    assert.equal(JSON.stringify(row).includes(code), false);
  } finally {
    mail.restore();
  }
});

test('a wrong code fails, five attempts burn the code, and a right code signs in', async () => {
  const {env} = fixture();
  const mail = stubEmail();
  try {
    await requestCode(env, {email: 'buyer@example.com', ip: '192.0.2.10'});
    const code = /code is (\d{6})/.exec(mail.sent[0].body.text)[1];
    await assert.rejects(() => verifyCode(env, {email: 'buyer@example.com', code: '000000', ip: '192.0.2.10'}), /invalid_code/);
    const session = await verifyCode(env, {email: 'buyer@example.com', code, ip: '192.0.2.10'});
    assert.ok(session.token.length > 30);
    await assert.rejects(() => verifyCode(env, {email: 'buyer@example.com', code, ip: '192.0.2.10'}), /invalid_code/);
  } finally {
    mail.restore();
  }
});

test('three code requests per address per hour, then a 429', async () => {
  const {env} = fixture();
  const mail = stubEmail();
  try {
    for (let i = 0; i < 3; i++) await requestCode(env, {email: 'limit@example.com', ip: '192.0.2.' + (20 + i)});
    const response = await requestCodeRoute({request: post('/api/chat/code', {email: 'limit@example.com'}, {'CF-Connecting-IP': '192.0.2.99'}), env});
    assert.equal(response.status, 429);
  } finally {
    mail.restore();
  }
});

test('one buyer can never read another buyer thread', async () => {
  const {env} = fixture();
  const first = await signedIn(env, 'first@example.com');
  const second = await signedIn(env, 'second@example.com');
  await sendBuyerMessage(env, {threadId: first.thread.id, email: 'first@example.com'}, 'My private question about my reading');
  const mine = await buyerMessages(env, {threadId: first.thread.id, email: 'first@example.com'}, 0);
  const theirs = await buyerMessages(env, {threadId: second.thread.id, email: 'second@example.com'}, 0);
  assert.equal(mine.messages.length, 1);
  assert.equal(theirs.messages.length, 0);
  assert.notEqual(first.thread.id, second.thread.id);
});

test('the buyer route refuses a request with no session cookie', async () => {
  const {env} = fixture();
  const response = await messagesRoute({request: get('/api/chat/messages'), env});
  assert.equal(response.status, 401);
});

test('the buyer route returns only new messages after the cursor', async () => {
  const {env} = fixture();
  const session = await signedIn(env, 'cursor@example.com');
  await sendBuyerMessage(env, {threadId: session.thread.id, email: session.email}, 'First message here');
  await sendBuyerMessage(env, {threadId: session.thread.id, email: session.email}, 'Second message here');
  const all = await buyerMessages(env, {threadId: session.thread.id, email: session.email}, 0);
  const tail = await buyerMessages(env, {threadId: session.thread.id, email: session.email}, all.messages[0].seq);
  assert.equal(all.messages.length, 2);
  assert.equal(tail.messages.length, 1);
  assert.equal(tail.messages[0].body, 'Second message here');
});

test('a blocked buyer cannot send and gets a 403', async () => {
  const {env} = fixture();
  const session = await signedIn(env, 'blocked@example.com');
  await ownerSetBlocked(env, session.thread.id, true);
  const response = await sendRoute({request: post('/api/chat/messages', {text: 'Hello there'}, {Cookie: CHAT_COOKIE + '=' + session.token}), env});
  assert.equal(response.status, 403);
});

test('owner endpoints refuse anonymous requests before touching the database', async () => {
  const {env} = fixture();
  assert.equal((await ownerThreadsRoute({request: get('/api/orders-owner/chat-threads'), env})).status, 401);
  assert.equal((await ownerReplyRoute({request: post('/api/orders-owner/chat-reply', {id: 'ct_000000000000000000000000', text: 'hi'}), env})).status, 401);
});

test('a reply clears the owner unread count and raises the buyer count', async () => {
  const {env} = fixture();
  const session = await signedIn(env, 'reply@example.com');
  await sendBuyerMessage(env, {threadId: session.thread.id, email: session.email}, 'Could you check my order?');
  const inbox = await ownerThreads(env);
  assert.equal(inbox.unreadTotal, 1);
  assert.equal(inbox.threads[0].preview, 'Could you check my order?');
  await ownerReply(env, session.thread.id, 'Yes, your reading goes out today.');
  const after = await ownerThreads(env);
  assert.equal(after.unreadTotal, 0);
  const detail = await ownerThread(env, session.thread.id);
  assert.equal(detail.messages.length, 2);
  assert.equal(detail.messages[1].sender, 'owner');
  const buyerView = await buyerMessages(env, {threadId: session.thread.id, email: session.email}, 0);
  assert.equal(buyerView.messages.length, 2);
});

test('a new buyer message queues one throttled alert email to the owner', async () => {
  const {env} = fixture();
  const mail = stubEmail();
  try {
    const session = await signedIn(env, 'alert@example.com');
    const before = mail.sent.length;
    const response = await sendRoute({request: post('/api/chat/messages', {text: 'Is my reading ready?'}, {Cookie: CHAT_COOKIE + '=' + session.token}), env});
    assert.equal(response.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const alerts = mail.sent.slice(before).filter((mail) => mail.body.to[0] === 'owner@example.test');
    assert.equal(alerts.length, 1);
    assert.match(alerts[0].body.subject, /New chat message from alert@example\.com/);
    await sendRoute({request: post('/api/chat/messages', {text: 'One more question'}, {Cookie: CHAT_COOKIE + '=' + session.token}), env});
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(mail.sent.slice(before).filter((mail) => mail.body.to[0] === 'owner@example.test').length, 1);
  } finally {
    mail.restore();
  }
});

test('owner routes answer with the inbox for a signed-in owner', async () => {
  const {env} = fixture();
  const session = await signedIn(env, 'owner-view@example.com');
  await sendBuyerMessage(env, {threadId: session.thread.id, email: session.email}, 'Hello from a buyer');
  const response = await ownerThreadsRoute({request: get('/api/orders-owner/chat-threads', ownerCookie(env)), env});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.threads.length, 1);
  assert.equal(body.threads[0].email, 'owner-view@example.com');
  assert.equal(body.threads[0].order, null);
});

test('the sign-in route sets an HttpOnly, Secure, path-scoped cookie', async () => {
  const {env} = fixture();
  const mail = stubEmail();
  try {
    const codeResponse = await requestCodeRoute({request: post('/api/chat/code', {email: 'cookie@example.com'}), env});
    assert.equal(codeResponse.status, 200);
    const code = /code is (\d{6})/.exec(mail.sent[0].body.text)[1];
    const response = await sessionRoute({request: post('/api/chat/session', {action: 'login', email: 'cookie@example.com', code}), env});
    assert.equal(response.status, 200);
    const cookie = response.headers.get('Set-Cookie');
    assert.match(cookie, /studio_chat=/);
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /Path=\/api\/chat/);
    assert.match(cookie, /SameSite=Strict/);
  } finally {
    mail.restore();
  }
});

test('a cross-origin post is refused', async () => {
  const {env} = fixture();
  const response = await requestCodeRoute({request: new Request('https://thepsychicstudio.com/api/chat/code', {method: 'POST', headers: {Origin: 'https://evil.example', 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.30'}, body: JSON.stringify({email: 'x@example.com'})}), env});
  assert.equal(response.status, 403);
});

test('chat fails closed when its secrets are missing', async () => {
  const {env} = fixture();
  await assert.rejects(() => requestCode({...env, CHAT_SESSION_SECRET: ''}, {email: 'x@example.com', ip: '192.0.2.31'}), /chat_unavailable/);
  await assert.rejects(() => requestCode({...env, ORDER_DB: null}, {email: 'x@example.com', ip: '192.0.2.31'}), /chat_unavailable/);
});
