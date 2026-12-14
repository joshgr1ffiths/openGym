// Gym & Food mailbox: the static site plus a few routes under /inbox for what the iPhone sends
// (Shortcuts: steps, active energy, workouts, a weigh-in; later Claude's advice). The app collects
// it when it opens. One owner: the first app to claim the mailbox sets its key, stored hashed.
//
//   POST /inbox/claim            { key }            first claim sets the key; the same key again is fine
//   POST /inbox/push?kind=health  text or JSON body  (Authorization: Bearer <key>, or ?key=)
//   GET  /inbox/pull?after=<id>                      items newer than `after`, oldest first
//
// Items are kept 45 days (KV expiry). Everything else goes to the static assets.
const KEEP_S = 45 * 86400
const MAX_BODY = 2 * 1024 * 1024 // a week of raw Health samples, one line each
const KINDS = new Set(['health', 'advice', 'note'])

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
})
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
}
function keyOf(req, url) {
  const h = req.headers.get('authorization') || ''
  const m = h.match(/^Bearer\s+(.+)$/i)
  return (m ? m[1] : url.searchParams.get('key') || '').trim()
}
async function authed(env, req, url) {
  const key = keyOf(req, url)
  const owner = await env.INBOX.get('owner')
  return !!key && !!owner && owner === await sha(key)
}

async function inbox(req, env, url) {
  const path = url.pathname.replace(/\/+$/, '')
  if (path === '/inbox/claim' && req.method === 'POST') {
    let key = ''
    try { key = String((await req.json()).key || '').trim() } catch { /* empty */ }
    if (key.length < 24) return json({ error: 'key too short' }, 400)
    const owner = await env.INBOX.get('owner'), mine = await sha(key)
    if (owner && owner !== mine) return json({ error: 'claimed' }, 409)
    if (!owner) await env.INBOX.put('owner', mine)
    return json({ ok: true })
  }
  if (path === '/inbox/push' && req.method === 'POST') {
    if (!(await authed(env, req, url))) return json({ error: 'unauthorized' }, 401)
    const kind = url.searchParams.get('kind') || 'health'
    if (!KINDS.has(kind)) return json({ error: 'kind' }, 400)
    const body = await req.text()
    if (!body.trim()) return json({ error: 'empty' }, 400)
    if (body.length > MAX_BODY) return json({ error: 'too large' }, 413)
    // sortable id: time, then a random tail
    const id = Date.now().toString(36).padStart(9, '0') + '-' + crypto.randomUUID().slice(0, 8)
    await env.INBOX.put('item:' + id, JSON.stringify({ id, kind, at: Date.now(), type: req.headers.get('content-type') || '', body }), { expirationTtl: KEEP_S })
    return json({ ok: true, id })
  }
  if (path === '/inbox/pull' && req.method === 'GET') {
    if (!(await authed(env, req, url))) return json({ error: 'unauthorized' }, 401)
    const after = url.searchParams.get('after') || ''
    const items = []
    let cursor
    do {
      const page = await env.INBOX.list({ prefix: 'item:', cursor })
      for (const k of page.keys) {
        const id = k.name.slice(5)
        if (id > after) items.push(id)
      }
      cursor = page.list_complete ? undefined : page.cursor
    } while (cursor && items.length < 500)
    items.sort()
    const out = []
    for (const id of items.slice(0, 100)) {
      const v = await env.INBOX.get('item:' + id)
      if (v) out.push(JSON.parse(v))
    }
    return json({ items: out, more: items.length > 100 })
  }
  if (path === '/inbox/ping') return json({ ok: true, claimed: !!(await env.INBOX.get('owner')) })
  return json({ error: 'not found' }, 404)
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname === '/inbox' || url.pathname.startsWith('/inbox/')) {
      try { return await inbox(req, env, url) } catch (e) { return json({ error: 'failed' }, 500) }
    }
    return env.ASSETS.fetch(req)
  },
}
