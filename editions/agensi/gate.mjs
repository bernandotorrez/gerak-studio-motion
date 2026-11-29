/**
 * Licence gate for the Agensi marketplace edition.
 * Agensi delivers paid skills through the buyer's agent with a licence notice carrying the
 * order ID, so this edition does not ask for a License Key and makes no licence network call.
 */
export async function requireValidLicense() {
  return { active: true, edition: 'agensi' };
}
