/**
 * Licence gate used by voice.mjs and render.mjs.
 * Direct edition (this file): requires an activated License Key via license.mjs.
 * The marketplace edition built by `npm run pack:agensi` swaps this file for
 * editions/agensi/gate.mjs, so voice.mjs and render.mjs never change between editions.
 */
export { requireValidLicense } from './license.mjs';
