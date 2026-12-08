import { clearAuthCookie, jsonOk } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';

export async function POST() {
  return clearAuthCookie(jsonOk({ signedOut: true }));
}
