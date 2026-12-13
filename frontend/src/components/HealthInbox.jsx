// Gym & Food: Settings → Data & backup → iPhone Health. Sets up the mailbox (combined/worker.js)
// the Shortcut posts to, gives the link the Shortcut needs, and says what arrived last.
import { useEffect, useState } from 'react'
import { useUI } from '../store/useUI.js'
import { Button } from './ui.jsx'
import { copyText } from '../lib/clipboard.js'
import { fmtNum } from '../lib/format.js'

const KEY = 'gf_inbox_key'
const read = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch { return d } }
const newKey = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, '0')).join('') }

export function healthInboxSheet() {
  useUI.getState().openSheet(close => <HealthInbox close={close} />)
}

function HealthInbox({ close }) {
  const toast = m => useUI.getState().toast(m)
  const [key, setKey] = useState(() => { try { return localStorage.getItem(KEY) || '' } catch { return '' } })
  const [typed, setTyped] = useState('')
  const [taken, setTaken] = useState(false)
  const [health, setHealth] = useState(() => read('gf_health', null))
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const on = () => setHealth(read('gf_health', null))
    window.addEventListener('gf-inbox', on)
    return () => window.removeEventListener('gf-inbox', on)
  }, [])
  const claim = async k => {
    setBusy(true)
    try {
      const r = await fetch('/inbox/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k }) })
      if (r.status === 409) { setTaken(true); toast('This mailbox already has a key'); return }
      if (!r.ok) throw new Error()
      localStorage.setItem(KEY, k); setKey(k); setTaken(false)
      window.gfInbox?.pull()
    } catch { toast('Could not reach the mailbox. Are you online?') } finally { setBusy(false) }
  }
  const base = location.origin + '/inbox/push?kind=health&key=' + key
  const day = new Date(); const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  const last = health?.last
  return <div>
    <h3>iPhone Health</h3>
    {!key ? <>
      <p className="small muted">A private mailbox on your site. An iPhone Shortcut sends it your steps, active calories, workouts from Zepp or Strava, and weigh-ins. This app collects them each time it opens.</p>
      {!taken
        ? <Button variant="primary" style={{ width: '100%' }} disabled={busy} onClick={() => claim(newKey())}>Set up the mailbox</Button>
        : <>
          <p className="small">This mailbox was set up before. Paste its key (it is at the end of the link in your Shortcut).</p>
          <input className="input" value={typed} onChange={e => setTyped(e.target.value.trim().replace(/^.*key=/, ''))} placeholder="key" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <Button variant="primary" style={{ width: '100%', marginTop: 10 }} disabled={busy || typed.length < 24} onClick={() => claim(typed)}>Use this key</Button>
        </>}
    </> : <>
      <p className="small muted">Your Shortcut sends to this link. Keep it private: it is the key to your mailbox.</p>
      <div className="input" style={{ wordBreak: 'break-all', fontSize: 13, userSelect: 'all' }}>{base}</div>
      <Button variant="primary" style={{ width: '100%', marginTop: 10 }} onClick={() => copyText(base).then(() => toast('Link copied'), () => toast('Select the link and copy it'))}>Copy the Shortcut link</Button>
      <div style={{ marginTop: 18 }}>
        <div><b>Today</b></div>
        <div className="small">{health?.steps?.[today] != null ? fmtNum(health.steps[today]) + ' steps' : 'No steps yet'} · {health?.kcal?.[today] != null ? fmtNum(health.kcal[today]) + ' active kcal' : 'no active energy yet'}</div>
        <div className="small muted" style={{ marginTop: 6 }}>{last
          ? `Last upload ${new Date(last.at).toLocaleString()}: ${last.steps} step days, ${last.kcal} energy days, ${last.workouts} workouts, ${last.weights} weigh-ins`
          : 'Nothing has arrived yet.'}</div>
      </div>
      <Button style={{ width: '100%', marginTop: 12 }} disabled={busy} onClick={async () => {
        setBusy(true)
        const n = await window.gfInbox?.pull()
        setBusy(false); setHealth(read('gf_health', null))
        toast(n == null ? 'Could not reach the mailbox' : n ? `${n} new upload${n === 1 ? '' : 's'}` : 'Nothing new')
      }}>Check now</Button>
    </>}
    <Button variant="ghost" style={{ width: '100%', marginTop: 8 }} onClick={close}>Done</Button>
  </div>
}
