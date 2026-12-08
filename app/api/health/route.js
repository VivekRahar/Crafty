import { getDbMode } from '../../../server/db.js';
import { ensureBackendReady, jsonError, jsonOk } from '../../../server/nextHelpers.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureBackendReady();
    return jsonOk({
      status: 'ok',
      app: 'Crafty',
      runtime: 'next.js',
      database: getDbMode(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Health check error:', err);
    return jsonError('Crafty backend health check failed.', 500);
  }
}
