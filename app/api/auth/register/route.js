import { dbStore } from '../../../../server/db.js';
import { hashPassword, signToken } from '../../../../server/auth.js';
import { ensureBackendReady, jsonError, jsonOk, setAuthCookie } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await ensureBackendReady();
    const body = await request.json().catch(() => ({}));
    const name = String(body?.name || '').trim();
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    const requestedRole = String(body?.role || 'buyer').trim();
    const role = ['buyer', 'artisan', 'expert'].includes(requestedRole) ? requestedRole : 'buyer';

    if (name.length < 2) {
      return jsonError('Please enter your full name (at least 2 characters).', 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonError('Please enter a valid email address.', 400);
    }
    if (password.length < 6) {
      return jsonError('Password must be at least 6 characters.', 400);
    }

    const existing = await dbStore.findUserByEmail(email);
    if (existing) {
      return jsonError('An account with this email already exists in Crafty.', 409);
    }

    const passwordHash = hashPassword(password);
    const user = await dbStore.createUser({ name, email, passwordHash, role });
    const token = signToken(user);
    return setAuthCookie(jsonOk({ user, token }, 201), token);
  } catch (err) {
    console.error('Register error:', err);
    return jsonError('Failed to create Crafty account.', 500);
  }
}
