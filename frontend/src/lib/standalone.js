// The combined app (combined/README.md): this web build is served as static files next to
// openNutrition, with no openGym server behind it. Set at build time (VITE_STANDALONE=1); every
// other build compiles it to false.
//
// It runs the way a phone in local mode does: always the guest profile, data in this browser,
// no sign-in, no sync, and nothing that needs the openGym server (the offline build's caps,
// lib/build-caps.js). api() refuses at once instead of asking an address that has no API.
export const STANDALONE = import.meta.env.VITE_STANDALONE === '1'
