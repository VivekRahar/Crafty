import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { NextResponse } from 'next/server';
import { ensureDatabase } from './db.js';
import { verifyToken } from './auth.js';

export const AUTH_COOKIE_NAME = 'crafty_token';
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const uploadsDir = path.join(process.cwd(), 'server', 'uploads');
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function ensureBackendReady() {
  await ensureDatabase();
}

export function jsonOk(payload, status = 200) {
  return NextResponse.json(payload, { status });
}

export function jsonError(message, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function setAuthCookie(response, token) {
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return response;
}

export function clearAuthCookie(response) {
  response.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export function extractBearerOrCookieToken(request) {
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = request.cookies?.get(AUTH_COOKIE_NAME)?.value;
  return cookieToken || null;
}

export function getOptionalUser(request) {
  const token = extractBearerOrCookieToken(request);
  return verifyToken(token);
}

export function requireAuthUser(request) {
  const user = getOptionalUser(request);
  if (!user) {
    return {
      user: null,
      error: jsonError('Authentication required. Please sign in to Crafty.', 401),
    };
  }
  return { user, error: null };
}

export function requireExpertOrAdminUser(request) {
  const { user, error } = requireAuthUser(request);
  if (error) return { user: null, error };
  if (!['expert', 'admin'].includes(user.role)) {
    return {
      user: null,
      error: jsonError('GI Expert or Admin role required to access this review action.', 403),
    };
  }
  return { user, error: null };
}

export async function parseUploadedImage(fileEntry) {
  if (!fileEntry || typeof fileEntry === 'string' || typeof fileEntry.arrayBuffer !== 'function') {
    return null;
  }
  if (fileEntry.size === 0) return null;

  const mimetype = String(fileEntry.type || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mimetype)) {
    throw new Error('Only JPG, PNG, or WEBP images up to 5 MB are supported.');
  }
  if (fileEntry.size > MAX_UPLOAD_BYTES) {
    throw new Error('Uploaded image exceeds the 5 MB Crafty backend limit.');
  }

  const arrayBuf = await fileEntry.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    originalname: fileEntry.name || 'craft-upload.jpg',
    mimetype,
    size: fileEntry.size,
  };
}

export async function saveUploadedFile(file) {
  if (!file) return null;

  if (!isServerless) {
    try {
      fs.mkdirSync(uploadsDir, { recursive: true });
      const ext =
        file.mimetype === 'image/png'
          ? '.png'
          : file.mimetype === 'image/webp'
          ? '.webp'
          : '.jpg';
      const storedName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      fs.writeFileSync(path.join(uploadsDir, storedName), file.buffer);
      return `/uploads/${storedName}`;
    } catch {
      // Fall through to inline thumbnail on read-only filesystems
    }
  }

  const thumb = await sharp(file.buffer, { failOn: 'none' })
    .resize(360, 360, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 78 })
    .toBuffer();
  return `data:image/jpeg;base64,${thumb.toString('base64')}`;
}
