/*
 * DevCol World: optional Discord sign-in + cloud save. Cloudflare Workers module.
 *
 * !! UNTESTED DRAFT. Written WITHOUT access to the real backend (devcol-main/devcol-analytics, served at a.devcol.net).
 * !! It has only been syntax-checked (node --check). Nothing here has ever talked to Discord, D1 or a real Worker.
 * !! Assumptions to check against devcol-analytics before use:
 *      1. Routing: that repo has its own router. Call `handleWorld(request, env, ctx)` from it for any path that starts
 *         with /world/ ; it returns a Response, or null when the path is not ours. `export default` below is only for
 *         running this file alone (wrangler dev) while testing.
 *      2. It already answers CORS / OPTIONS for /lb and /collect. Make sure its global CORS handling does not run first
 *         and answer /world/* with a different origin policy (ours: https://devcol.net only, no wildcard).
 *      3. The D1 binding is called DB there (change `env.DB` if not) and the migration folder/naming convention.
 *      4. Whether request logging / Logpush / observability is on. /world/auth/callback has the Discord `code` in its
 *         query string. Keep that URL out of logs (or accept that the code is single-use and short-lived).
 *      5. Whether it already has an HMAC / hashing helper or a rate limiter to reuse instead of the ones below.
 *      6. The continue-code format must match docs/public/world/js/engine/save.js (32 payload bits + 8-bit checksum,
 *         Crockford base32, `DC-XXXX-XXXX`). If save.js ever grows past 32 progress bits the code gets longer: update
 *         PAYLOAD_BITS, CODE_RE and the checksum here in the same change.
 *
 * Secrets (wrangler secret put): SESSION_SECRET (>= 32 random bytes, base64), DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET.
 * Optional vars: WORLD_ORIGIN (default https://devcol.net), WORLD_CALLBACK (default https://a.devcol.net/world/auth/callback).
 * Optional binding: WORLD_RL (Workers Rate Limiting binding) used as a coarse per-client throttle.
 *
 * D1 (see README.md for the migration):
 *   world_saves(discord_id TEXT PRIMARY KEY, bits INTEGER NOT NULL, updated_at INTEGER NOT NULL)
 *   world_login_codes(code_hash TEXT PRIMARY KEY, discord_id TEXT NOT NULL, expires_at INTEGER NOT NULL)
 * Progress is stored as the 32 payload bits (an integer) and merged in SQL with `|`, so a stale device can never lower
 * saved progress and two simultaneous PUTs cannot lose each other's bits.
 * KV alternative: key `save:<discord_id>` -> bits as a decimal string, `login:<code_hash>` with expirationTtl 60.
 * KV has no atomic OR (read-merge-write can lose a bit in a race, which the next PUT repairs) and no atomic
 * single-use delete (a one-time login code could be redeemed twice within KV's ~60 s propagation), so D1 is preferred.
 *
 * Nothing here logs request URLs, headers, tokens or ids. Do not add such logging.
 */

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // Crockford base32, same as save.js
const PAYLOAD_BITS = 32
const CODE_RE = /^DC-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/ // exactly what exportCode() produces
const SNOWFLAKE_RE = /^[0-9]{15,25}$/
const SESSION_TTL = 30 * 24 * 3600 // seconds. A stolen token works this long (see README, open risks)
const LOGIN_CODE_TTL = 60 // seconds the one-time code in the redirect fragment is valid
const TX_TTL = 600 // seconds the user has to finish the Discord screen
const MAX_BODY = 256 // bytes. A PUT body is {"code":"DC-XXXX-XXXX"}

const enc = new TextEncoder()

// ---------- small helpers ----------

const b64u = buf => {
  let s = ''
  const a = new Uint8Array(buf)
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i])
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64u = s => {
  const p = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)
  const bin = atob(p)
  const a = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i)
  return a
}
const randomB64u = n => b64u(crypto.getRandomValues(new Uint8Array(n)))
const sha256 = async s => b64u(await crypto.subtle.digest('SHA-256', enc.encode(s)))

async function hmacKey(env) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET not set')
  return crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}
async function sign(env, text) {
  return b64u(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(text)))
}
async function verifySig(env, text, sig) {
  try { return await crypto.subtle.verify('HMAC', await hmacKey(env), unb64u(sig), enc.encode(text)) } catch (e) { return false }
}

// Signed blob: base64url(JSON).signature. Used for the session token and the sign-in transaction cookie.
async function seal(env, obj) {
  const body = b64u(enc.encode(JSON.stringify(obj)))
  return body + '.' + await sign(env, body)
}
async function open(env, sealed) {
  if (typeof sealed !== 'string' || sealed.length > 1500) return null
  const i = sealed.indexOf('.')
  if (i < 1) return null
  const body = sealed.slice(0, i)
  if (!await verifySig(env, body, sealed.slice(i + 1))) return null
  try {
    const obj = JSON.parse(new TextDecoder().decode(unb64u(body)))
    return obj && typeof obj === 'object' && obj.e > Date.now() / 1000 ? obj : null // e = expiry (unix seconds)
  } catch (e) { return null }
}

// ---------- continue code <-> bits (mirror of save.js; keep in sync) ----------

function checksum(bits) {
  let c = 0xa5
  for (let i = 0; i < PAYLOAD_BITS; i += 8) {
    let b = 0
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]
    c = (c * 31 + b + i) & 255
  }
  return c
}
// Returns the payload as a number (first bit = most significant), or -1 if the checksum is wrong.
function decodeCode(code) {
  if (typeof code !== 'string' || !CODE_RE.test(code)) return -1
  const s = code.slice(3).replace('-', '')
  const bits = []
  for (const ch of s) { const v = ALPHABET.indexOf(ch); for (let j = 4; j >= 0; j--) bits.push((v >> j) & 1) }
  let cs = 0
  for (let j = 0; j < 8; j++) cs = (cs << 1) | bits[PAYLOAD_BITS + j]
  if (cs !== checksum(bits)) return -1
  let n = 0
  for (let i = 0; i < PAYLOAD_BITS; i++) n = n * 2 + bits[i]
  return n
}
function encodeBits(n) {
  const bits = new Array(PAYLOAD_BITS).fill(0)
  for (let i = PAYLOAD_BITS - 1; i >= 0; i--) { bits[i] = n % 2; n = Math.floor(n / 2) }
  const cs = checksum(bits)
  for (let j = 7; j >= 0; j--) bits.push((cs >> j) & 1)
  let s = ''
  for (let i = 0; i < bits.length; i += 5) {
    let v = 0
    for (let j = 0; j < 5; j++) v = (v << 1) | bits[i + j]
    s += ALPHABET[v]
  }
  return 'DC-' + s.slice(0, 4) + '-' + s.slice(4)
}

// ---------- responses / CORS ----------

const origin = env => env.WORLD_ORIGIN || 'https://devcol.net'
const callbackUrl = env => env.WORLD_CALLBACK || 'https://a.devcol.net/world/auth/callback'

function json(env, status, obj, extra) {
  const h = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': origin(env),
    Vary: 'Origin',
    ...extra,
  }
  return new Response(status === 204 ? null : JSON.stringify(obj === undefined ? {} : obj), { status, headers: h })
}
function redirect(url, cookies) {
  const h = new Headers({ Location: url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  for (const c of cookies || []) h.append('Set-Cookie', c)
  return new Response(null, { status: 302, headers: h })
}
const txCookie = (v, maxAge) => `dcw_tx=${v}; Max-Age=${maxAge}; Path=/world/auth; Secure; HttpOnly; SameSite=Lax`

// Only ever send people back to the World page on our own origin.
function safeReturn(env, raw) {
  try {
    const u = new URL(raw)
    if (u.origin !== origin(env) || !u.pathname.startsWith('/world/')) return null
    return u.origin + u.pathname + u.search // fragment dropped on purpose
  } catch (e) { return null }
}

async function throttle(env, request, bucket) {
  if (!env.WORLD_RL) return true
  try {
    const key = bucket + ':' + (request.headers.get('CF-Connecting-IP') || 'x') // used in memory by the limiter, never stored by us
    return (await env.WORLD_RL.limit({ key })).success
  } catch (e) { return true }
}

// ---------- routes ----------

// GET /world/auth/start?return=<url>  -> 302 to Discord. State + PKCE: the verifier never leaves our HttpOnly cookie.
async function authStart(request, env, url) {
  const back = safeReturn(env, url.searchParams.get('return') || '')
  if (!back) return json(env, 400, { error: 'bad_return' })
  const state = randomB64u(24)
  const verifier = randomB64u(48)
  const challenge = b64u(await crypto.subtle.digest('SHA-256', enc.encode(verifier)))
  const tx = await seal(env, { n: state, v: verifier, r: back, e: Math.floor(Date.now() / 1000) + TX_TTL })
  const q = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: callbackUrl(env),
    scope: 'identify', // minimal: we only read the user id
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'none', // skip the consent screen when the user already approved; Discord falls back to it otherwise
  })
  return redirect('https://discord.com/oauth2/authorize?' + q, [txCookie(tx, TX_TTL)])
}

// GET /world/auth/callback?code=&state=  -> 302 back to /world/#dcw=<one-time code>
async function authCallback(request, env, url) {
  const cookie = /(?:^|;\s*)dcw_tx=([^;]+)/.exec(request.headers.get('Cookie') || '')
  const tx = cookie ? await open(env, cookie[1]) : null
  if (!tx) return json(env, 400, { error: 'expired' }) // no valid transaction: nothing safe to redirect to
  const clear = [txCookie('', 0)]
  const fail = reason => redirect(tx.r + '#dcw-error=' + reason, clear)
  if (url.searchParams.get('error')) return fail('denied')
  const state = url.searchParams.get('state') || ''
  const code = url.searchParams.get('code') || ''
  if (state !== tx.n || !code || code.length > 512) return fail('state')

  let accessToken = ''
  try {
    const tr = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.DISCORD_CLIENT_ID,
        client_secret: env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: callbackUrl(env),
        code_verifier: tx.v,
      }),
    })
    if (!tr.ok) return fail('exchange')
    accessToken = (await tr.json()).access_token || ''
    const me = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + accessToken } })
    if (!me.ok) return fail('profile')
    const id = String((await me.json()).id || '')
    if (!SNOWFLAKE_RE.test(id)) return fail('profile')

    const login = randomB64u(24)
    const now = Math.floor(Date.now() / 1000)
    await env.DB.prepare('DELETE FROM world_login_codes WHERE expires_at < ?').bind(now).run()
    await env.DB.prepare('INSERT INTO world_login_codes (code_hash, discord_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(login), id, now + LOGIN_CODE_TTL).run()
    return redirect(tx.r + '#dcw=' + login, clear)
  } catch (e) {
    return fail('server')
  } finally {
    // We never keep the Discord access token. Revoke it best-effort so nothing outlives this request.
    if (accessToken) {
      try {
        await fetch('https://discord.com/api/oauth2/token/revoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET, token: accessToken, token_type_hint: 'access_token' }),
        })
      } catch (e) { /* ignore */ }
    }
  }
}

async function readJson(request) {
  const text = await request.text()
  if (text.length > MAX_BODY) return null
  try { return JSON.parse(text) } catch (e) { return null }
}

// POST /world/auth/session { code } -> { token }
async function authSession(request, env) {
  const body = await readJson(request)
  const login = body && typeof body.code === 'string' && /^[A-Za-z0-9_-]{16,128}$/.test(body.code) ? body.code : ''
  if (!login) return json(env, 400, { error: 'bad_request' })
  // Atomic single use: the row is gone after the first successful redemption.
  const row = await env.DB.prepare('DELETE FROM world_login_codes WHERE code_hash = ? AND expires_at > ? RETURNING discord_id')
    .bind(await sha256(login), Math.floor(Date.now() / 1000)).first()
  if (!row) return json(env, 400, { error: 'invalid_code' })
  const token = await seal(env, { s: row.discord_id, e: Math.floor(Date.now() / 1000) + SESSION_TTL })
  return json(env, 200, { token })
}

async function userFrom(request, env) {
  const m = /^Bearer ([A-Za-z0-9_.-]{20,1500})$/.exec(request.headers.get('Authorization') || '')
  const t = m ? await open(env, m[1]) : null
  return t && SNOWFLAKE_RE.test(t.s || '') ? t.s : null
}

// GET|PUT|DELETE /world/save
async function saveRoute(request, env) {
  const id = await userFrom(request, env)
  if (!id) return json(env, 401, { error: 'unauthorized' })

  if (request.method === 'GET') {
    const row = await env.DB.prepare('SELECT bits, updated_at FROM world_saves WHERE discord_id = ?').bind(id).first()
    return row ? json(env, 200, { code: encodeBits(row.bits), updatedAt: row.updated_at }) : json(env, 404, { error: 'none' })
  }
  if (request.method === 'PUT') {
    const body = await readJson(request)
    const bits = body ? decodeCode(body.code) : -1
    if (bits < 0) return json(env, 400, { error: 'bad_code' })
    const now = Math.floor(Date.now() / 1000)
    // OR-merge in SQL: progress can only be added, never lowered, even by an old device or a replayed request.
    await env.DB.prepare(
      'INSERT INTO world_saves (discord_id, bits, updated_at) VALUES (?1, ?2, ?3) ' +
      'ON CONFLICT(discord_id) DO UPDATE SET bits = bits | excluded.bits, updated_at = excluded.updated_at'
    ).bind(id, bits, now).run()
    return json(env, 200, { ok: true })
  }
  if (request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM world_saves WHERE discord_id = ?').bind(id).run()
    return json(env, 204)
  }
  return json(env, 405, { error: 'method' }, { Allow: 'GET, PUT, DELETE, OPTIONS' })
}

// ---------- entry point ----------

export async function handleWorld(request, env, ctx) {
  const url = new URL(request.url)
  if (!url.pathname.startsWith('/world/')) return null
  const path = url.pathname.replace(/\/+$/, '')

  // Browser navigations (no CORS involved).
  if (request.method === 'GET' && (path === '/world/auth/start' || path === '/world/auth/callback')) {
    if (!await throttle(env, request, 'auth')) return json(env, 429, { error: 'rate_limited' })
    try { return path.endsWith('start') ? await authStart(request, env, url) : await authCallback(request, env, url) } catch (e) { return json(env, 500, { error: 'server' }) }
  }

  // fetch() calls from the page: strict CORS, devcol.net only.
  if (path === '/world/auth/session' || path === '/world/save') {
    if (request.headers.get('Origin') !== origin(env)) return new Response(null, { status: 403 })
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        'Access-Control-Allow-Origin': origin(env),
        'Access-Control-Allow-Methods': 'GET, PUT, DELETE, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      } })
    }
    if (!await throttle(env, request, path)) return json(env, 429, { error: 'rate_limited' })
    try {
      if (path === '/world/auth/session' && request.method === 'POST') return await authSession(request, env)
      if (path === '/world/save') return await saveRoute(request, env)
    } catch (e) { return json(env, 500, { error: 'server' }) }
    return json(env, 405, { error: 'method' })
  }
  return json(env, 404, { error: 'not_found' })
}

// Standalone entry for `wrangler dev` tests of this file only. In devcol-analytics call handleWorld from its router.
export default {
  async fetch(request, env, ctx) {
    return (await handleWorld(request, env, ctx)) || new Response('Not found', { status: 404 })
  },
}
