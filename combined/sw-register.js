// The food side's service worker (combined/make-sw.mjs) serves the app from its cache, so a new
// deploy only shows once the new worker has taken over AND the page has loaded again. A home-screen
// app is rarely reloaded by hand, so: look for a new version whenever the app comes to the front,
// and reload once the new one is in charge, but never while something is being typed.
;(function () {
  if (!('serviceWorker' in navigator)) return
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return
  var hadOne = !!navigator.serviceWorker.controller
  var pending = false
  function busy() {
    var a = document.activeElement
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)
  }
  function reload() {
    if (document.visibilityState === 'visible' && !busy()) location.reload()
    else pending = true
  }
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    // the very first install takes over a page that is already up to date
    if (hadOne) reload()
    hadOne = true
  })
  navigator.serviceWorker.register('/sw.js').then(function (reg) {
    // finish caching the app for offline use, in case the last start was too short for it
    navigator.serviceWorker.ready.then(function (r) { if (r.active) r.active.postMessage({ type: 'fill' }) }).catch(function () {})
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return
      if (pending) return reload()
      reg.update().catch(function () {})
    })
  }).catch(function () {})
  document.addEventListener('focusout', function () {
    if (pending) setTimeout(function () { if (pending && !busy()) location.reload() }, 1500)
  })
})()
