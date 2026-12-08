import { dbStore } from '../../../../server/db.js';
import { verifyPassword, signToken } from '../../../../server/auth.js';
import { ensureBackendReady, jsonError, jsonOk, setAuthCookie } from '../../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    await ensureBackendReady();
    const body = await request.json().catch(() => ({}));
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      return jsonError('Email and password are required.', 400);
    }

    const row = await dbStore.findUserByEmail(email);
    if (!row || !verifyPassword(password, row.passwordHash)) {
      return jsonError('Invalid email or password.', 401);
    }

    const user = { id: row.id, name: row.name, email: row.email, role: row.role };
    const token = signToken(user);
    return setAuthCookie(jsonOk({ user, token }), token);
  } catch (err) {
    console.error('Login error:', err);
    return jsonError('Failed to sign in to Crafty.', 500);
  }
}
