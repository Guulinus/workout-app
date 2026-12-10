// Forge push server (Cloudflare Workers free plan).
//
// The app keeps all your data on the phone. It only sends this server a list of
// upcoming reminders ("Saturday 10:00: your streak ends tomorrow") together with the
// push address of your phone. Each phone gets its own Durable Object that wakes up
// exactly when the next reminder is due (an alarm), sends it, and forgets it.
// The VAPID keys are made here on first use and never leave Cloudflare.
import { DurableObject } from 'cloudflare:workers'
import { makeVapidKeys, sendPush } from './webpush.js'

const SUBJECT = 'https://guulinus.github.io/workout-app/'
const ORIGINS = ['https://guulinus.github.io', 'http://localhost:5173', 'http://localhost:4173']
// only real push services, so this server can not be used to call anything else
const PUSH_HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/]
const MAX_ITEMS = 80
const HOUR = 3600_000

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } })
}

function validSubscription(s) {
  try {
    const u = new URL(s.endpoint)
    return u.protocol === 'https:' && PUSH_HOSTS.some((r) => r.test(u.hostname)) && typeof s.keys?.p256dh === 'string' && typeof s.keys?.auth === 'string' && s.keys.p256dh.length < 200 && s.keys.auth.length < 60
  } catch {
    return false
  }
}

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined)

function cleanItems(items) {
  const now = Date.now()
  if (!Array.isArray(items)) return []
  return items
    .filter((i) => i && Number.isFinite(i.at) && i.at > now - HOUR && i.at < now + 15 * 24 * HOUR && typeof i.title === 'string')
    .slice(0, MAX_ITEMS)
    .map((i) => ({ at: Math.round(i.at), title: str(i.title, 80), body: str(i.body, 240) ?? '', tag: str(i.tag, 40), url: str(i.url, 120), badge: Number.isInteger(i.badge) && i.badge >= 0 && i.badge < 100 ? i.badge : undefined, urgent: !!i.urgent }))
}

async function idFor(endpoint) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint))
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export class Keys extends DurableObject {
  async get() {
    let k = await this.ctx.storage.get('vapid')
    if (!k) {
      k = await makeVapidKeys()
      await this.ctx.storage.put('vapid', k)
    }
    return k
  }
}

export class Inbox extends DurableObject {
  async sync(sub, items, keys) {
    await this.ctx.storage.put({ sub, items, keys })
    await this.plan(items)
  }

  async plan(items) {
    if (!items.length) return this.ctx.storage.deleteAlarm()
    const next = Math.min(...items.map((i) => i.at))
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 500, next))
  }

  async alarm() {
    const data = await this.ctx.storage.get(['sub', 'items', 'keys'])
    const sub = data.get('sub')
    const keys = data.get('keys')
    const items = data.get('items') ?? []
    if (!sub || !keys) return
    const now = Date.now() + 1500
    const due = items.filter((i) => i.at <= now)
    const later = items.filter((i) => i.at > now)
    for (const i of due) {
      if (now - i.at > 3 * HOUR) continue // too late to still be useful
      const status = await sendPush(sub, i, keys, SUBJECT)
      if (status === 404 || status === 410) {
        // the phone removed the permission: forget everything
        await this.ctx.storage.deleteAll()
        return
      }
    }
    await this.ctx.storage.put('items', later)
    await this.plan(later)
  }

  async test(sub, keys) {
    return sendPush(sub, { title: 'Forge', body: 'Benachrichtigungen sind an. So sehen sie aus.', tag: 'test', urgent: true }, keys, SUBJECT)
  }

  async remove() {
    await this.ctx.storage.deleteAlarm()
    await this.ctx.storage.deleteAll()
  }
}

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') ?? ''
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
    const url = new URL(req.url)
    const keysStub = env.KEYS.get(env.KEYS.idFromName('vapid'))
    try {
      if (req.method === 'GET' && url.pathname === '/key') {
        const k = await keysStub.get()
        return json({ publicKey: k.publicKey }, 200, origin)
      }
      if (req.method !== 'POST') return json({ error: 'not found' }, 404, origin)
      const body = await req.json()
      const sub = body?.subscription
      if (!validSubscription(sub)) return json({ error: 'bad subscription' }, 400, origin)
      const inbox = env.INBOX.get(env.INBOX.idFromName(await idFor(sub.endpoint)))
      const clean = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } }
      if (url.pathname === '/sync') {
        const items = cleanItems(body.items)
        await inbox.sync(clean, items, await keysStub.get())
        return json({ ok: true, items: items.length }, 200, origin)
      }
      if (url.pathname === '/test') {
        const status = await inbox.test(clean, await keysStub.get())
        return json({ ok: status >= 200 && status < 300, status }, 200, origin)
      }
      if (url.pathname === '/remove') {
        await inbox.remove()
        return json({ ok: true }, 200, origin)
      }
      return json({ error: 'not found' }, 404, origin)
    } catch (e) {
      return json({ error: String(e?.message ?? e) }, 500, origin)
    }
  },
}
