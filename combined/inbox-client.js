// Gym & Food: collects what the iPhone sent to the mailbox (combined/worker.js), on both halves of
// the app, each time one opens or comes back to the front. A plain script, no build step: the gym
// and food pages both load it from /inbox-client.js.
//
// What the Shortcut sends is text, one thing per line, fields split by "|":
//   steps|2026-12-13|8532              the day's steps
//   kcal|2026-12-13|512                the day's active energy, kcal
//   steps|2026-12-13|5600|iphone       the same from one source only (one line per source and day)
// Shortcuts adds up every source's samples, so an iPhone and a watch together count a walk twice.
// With a source on the line, the day keeps the highest source instead of the sum: the iPhone on a
// day without the watch, the watch on a day it was worn.
//   workout|<start>|<end>|<type>|<source>|<km>   a workout (start and end as dates with times)
//   weight|<when>|82.4 kg              a weigh-in
// Dates may be ISO ("2026-12-13", "2026-12-13T07:30:00Z") or as Shortcuts writes them
// ("13 Dec 2026", "13 Dec 2026 at 07:30", and on a UK iPhone "13/12/2026, 12:00": day first). Numbers may carry thousands commas and units.
//
// Kept in this browser (localStorage):
//   gf_inbox_key     the mailbox key           gf_inbox_after  the newest item collected
//   gf_health        { steps: { day: n }, kcal: { day: n }, at, last }   (the newest upload of a day wins)
//   gf_inbox_gym     workouts and weigh-ins waiting for the gym half to take them in
//   gf_inbox_advice  advice items waiting for the gym half (Stage 6)
(function (root) {
  var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }
  var pad = function (n) { return (n < 10 ? '0' : '') + n }
  var isoDay = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) }

  // "2026-12-13T07:30:00+00:00" · "2026-12-13 07:30" · "13 Dec 2026 at 07:30" · "Dec 13, 2026, 7:30 PM" → Date
  function when(s) {
    var v = String(s || '').trim()
    if (!v) return null
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { var p = v.split('-'); return new Date(+p[0], p[1] - 1, +p[2], 12) }
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}/.test(v)) {
      var t = Date.parse(v.replace(' ', 'T'))
      if (!isNaN(t)) return new Date(t)
    }
    // 13/12/2026 · 13.12.2026 · 13-12-2026, with a time or not: day first (a UK phone), unless the
    // second number cannot be a month
    var dm = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})(.*)$/)
    if (dm) {
      var a = +dm[1], b = +dm[2], dd = a, mm = b
      if (b > 12 && a <= 12) { dd = b; mm = a }
      if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null
      var hh = 12, mn = 0, tt = dm[4].match(/(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([AaPp][Mm])?/)
      if (tt) {
        hh = +tt[1]; mn = +tt[2]
        if (tt[3]) { var pm2 = /p/i.test(tt[3]); if (pm2 && hh < 12) hh += 12; if (!pm2 && hh === 12) hh = 0 }
      }
      return new Date(+dm[3], mm - 1, dd, hh, mn)
    }
    var m = v.match(/^(?:[A-Za-z]+,?\s+)?(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})(.*)$/) ||
      v.match(/^(?:[A-Za-z]+,?\s+)?([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(.*)$/)
    if (!m) return null
    var day, mon
    if (/^\d/.test(m[1])) { day = +m[1]; mon = MON[m[2].toLowerCase()] } else { mon = MON[m[1].toLowerCase()]; day = +m[2] }
    if (!mon) return null
    var h = 12, mi = 0, tm = m[4].match(/(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([AaPp][Mm])?/)
    if (tm) {
      h = +tm[1]; mi = +tm[2]
      if (tm[3]) { var pm = /p/i.test(tm[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0 }
    }
    return new Date(+m[3], mon - 1, day, h, mi)
  }
  // "8,532" → 8532 · "512.4 kcal" → 512.4 · "82,4" → 82.4
  function num(s) {
    var v = String(s || '').replace(/[^\d.,-]/g, '')
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v)) v = v.replace(/,/g, '')
    else v = v.replace(',', '.')
    var n = parseFloat(v)
    return isFinite(n) ? n : null
  }

  function parseHealthLines(text) {
    var out = { steps: [], kcal: [], workouts: [], weights: [] }
    String(text || '').split(/\r?\n/).forEach(function (line) {
      var f = line.split('|').map(function (x) { return x.trim() })
      var k = (f[0] || '').toLowerCase()
      if (k === 'steps' || k === 'kcal' || k === 'energy') {
        var d = when(f[1]), n = num(f[2])
        // v unrounded: a raw sample can be half a kcal, and thousands of them make the day
        if (d && n != null && n >= 0) out[k === 'steps' ? 'steps' : 'kcal'].push({ d: isoDay(d), n: Math.round(n), v: n, src: (f[3] || '').toLowerCase() })
      } else if (k === 'workout') {
        var s = when(f[1]), e = when(f[2])
        if (s && e && e > s) out.workouts.push({ start: s.getTime(), end: e.getTime(), type: f[3] || '', source: f[4] || '', km: num(f[5]) || 0 })
      } else if (k === 'weight') {
        var at = when(f[1]), w = num(f[2])
        if (at && w) {
          if (/lb/i.test(f[2] || '')) w = Math.round(w * 0.45359237 * 100) / 100
          if (w > 20 && w < 400) out.weights.push({ at: at.getTime(), d: isoDay(at), w: w })
        }
      }
    })
    return out
  }

  var get = function (k, dflt) { try { var v = localStorage.getItem(k); return v == null ? dflt : JSON.parse(v) } catch (e) { return dflt } }
  var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { /* full or blocked */ } }
  var keyNow = function () { try { return localStorage.getItem('gf_inbox_key') || '' } catch (e) { return '' } }

  // One upload into the stores above. Pure enough to test: takes and returns the stores.
  // One upload's lines into { day: n }. Lines that name a source are added up per source (one
  // line a day, or every raw sample) and the day keeps its highest source; lines without one are
  // added up as they are. A day in this upload replaces what an older upload said about it.
  function dayTotals(lines, into) {
    var byDay = {}
    lines.forEach(function (x) {
      var day = byDay[x.d] || (byDay[x.d] = { plain: null, src: null })
      var v = x.v != null ? x.v : x.n
      if (x.src) { day.src = day.src || {}; day.src[x.src] = (day.src[x.src] || 0) + v }
      else day.plain = (day.plain || 0) + v
    })
    Object.keys(byDay).forEach(function (d) {
      var day = byDay[d]
      var best = null
      if (day.src) Object.keys(day.src).forEach(function (k) { if (best == null || day.src[k] > best) best = day.src[k] })
      into[d] = Math.round(best != null ? best : day.plain)
    })
    return into
  }

  // healthOnly: a second read of uploads already taken once, for their steps and calories only
  function take(item, stores, healthOnly) {
    var health = stores.health, gym = stores.gym, advice = stores.advice
    if (item.kind === 'health') {
      var p = parseHealthLines(item.body)
      dayTotals(p.steps, health.steps)
      dayTotals(p.kcal, health.kcal)
      if (healthOnly) { health.last = { id: item.id, at: item.at, steps: p.steps.length, kcal: p.kcal.length }; return stores }
      if (p.workouts.length || p.weights.length) gym.push({ id: item.id, at: item.at, workouts: p.workouts, weights: p.weights })
      health.last = { id: item.id, at: item.at, steps: p.steps.length, kcal: p.kcal.length, workouts: p.workouts.length, weights: p.weights.length }
    } else if (item.kind === 'advice' && !healthOnly) {
      advice.push({ id: item.id, at: item.at, body: item.body })
    }
    return stores
  }

  // A newer reader than the one that took the uploads in: read them all once more (they stay in the
  // mailbox 45 days), steps and calories only, so nothing on the gym side comes in twice.
  // gf_inbox_after only ever moves forward, so a replay cut short simply starts over next time.
  var READER = 2
  var busy = null
  function pull() {
    var key = keyNow()
    if (!key || busy || (typeof navigator !== 'undefined' && navigator.onLine === false)) return busy || Promise.resolve(null)
    var replay = (get('gf_inbox_reader', 1) || 1) < READER
    // with a replay, everything up to here was taken in before: its health lines only
    var upto = replay ? get('gf_inbox_after', '') || '' : ''
    var after = replay ? '' : get('gf_inbox_after', '') || ''
    var total = 0
    function page() {
      return fetch('/inbox/pull?after=' + encodeURIComponent(after), { headers: { authorization: 'Bearer ' + key }, cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)) })
        .then(function (res) {
          var items = (res && res.items) || []
          var stores = { health: get('gf_health', null) || { steps: {}, kcal: {} }, gym: get('gf_inbox_gym', []), advice: get('gf_inbox_advice', []) }
          items.forEach(function (it) { take(it, stores, !!upto && it.id <= upto) })
          // keep about four months of days
          var cut = isoDay(new Date(Date.now() - 120 * 864e5))
          ;['steps', 'kcal'].forEach(function (k) { Object.keys(stores.health[k]).forEach(function (d) { if (d < cut) delete stores.health[k][d] }) })
          stores.health.at = Date.now()
          set('gf_health', stores.health)
          set('gf_inbox_gym', stores.gym)
          set('gf_inbox_advice', stores.advice)
          if (items.length) after = items[items.length - 1].id
          if (after > (get('gf_inbox_after', '') || '')) set('gf_inbox_after', after)
          total += items.length
          if (res && res.more && items.length) return page()
          if (replay) set('gf_inbox_reader', READER)
          try { root.dispatchEvent(new CustomEvent('gf-inbox', { detail: { items: total } })) } catch (e) { /* old browser */ }
          return total
        })
    }
    busy = page()
      .catch(function () { return null })
      .then(function (n) { busy = null; return n })
    return busy
  }

  root.gfInboxLib = { parseHealthLines: parseHealthLines, when: when, num: num, take: take, dayTotals: dayTotals }
  root.gfInbox = { pull: pull, key: keyNow }
  if (typeof document !== 'undefined' && typeof fetch === 'function') {
    pull()
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') pull() })
  }
})(typeof window !== 'undefined' ? window : globalThis)
