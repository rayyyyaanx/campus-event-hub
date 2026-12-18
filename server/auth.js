import bcrypt from 'bcryptjs';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

export const COOKIE = 'ceh_session';
const SESSION_DAYS = 7;

export const fail = (status, message) => Object.assign(new Error(message), { status });

function b64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64url(text) {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function keyFor(secret) {
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

async function signToken(payload, secret) {
  const head = b64url(new TextEncoder().encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const data = new TextEncoder().encode(`${head}.${body}`);
  const signature = await crypto.subtle.sign('HMAC', await keyFor(secret), data);
  return `${head}.${body}.${b64url(new Uint8Array(signature))}`;
}

async function verifyToken(token, secret) {
  const parts = String(token ?? '').split('.');
  if (parts.length !== 3) return null;
  const [head, body, signature] = parts;
  const valid = await crypto.subtle.verify(
    'HMAC',
    await keyFor(secret),
    unb64url(signature),
    new TextEncoder().encode(`${head}.${body}`),
  );
  if (!valid) return null;
  const payload = JSON.parse(new TextDecoder().decode(unb64url(body)));
  if (payload?.exp && Date.now() / 1000 > payload.exp) return null;
  return payload;
}

/** Auth helpers shared by the local Node server and the hosted Worker. */
export function createAuth({ db, secret }) {
  const hashPassword = (plain) => bcrypt.hash(plain, 10);
  const checkPassword = (plain, hash) => bcrypt.compare(plain, hash ?? '');

  async function startSession(c, user) {
    const token = await signToken(
      {
        sub: user.id,
        role: user.role,
        domainId: user.domain_id ?? null,
        exp: Math.floor(Date.now() / 1000) + SESSION_DAYS * 24 * 60 * 60,
      },
      secret,
    );
    const secure = new URL(c.req.url).protocol === 'https:';
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      maxAge: SESSION_DAYS * 24 * 60 * 60,
      path: '/',
      secure,
    });
  }

  function endSession(c) {
    deleteCookie(c, COOKIE, { path: '/' });
  }

  async function sessionUser(c) {
    const token = getCookie(c, COOKIE);
    if (!token) return null;
    try {
      const payload = await verifyToken(token, secret);
      if (!payload?.sub) return null;
      const user = await db.get(
        `SELECT u.id, u.name, u.email, u.role, u.domain_id, d.name AS domain_name, d.slug AS domain_slug, u.bio
         FROM users u LEFT JOIN domains d ON d.id = u.domain_id WHERE u.id = ?`,
        payload.sub,
      );
      return user ?? null;
    } catch {
      return null;
    }
  }

  return { hashPassword, checkPassword, startSession, endSession, sessionUser };
}

/** A domain admin may only touch their own domain; super admins may touch any. */
export function assertDomainAccess(user, domainId) {
  if (!user) throw fail(401, 'Sign in to continue.');
  if (user.role === 'super_admin') return;
  if (user.role !== 'domain_admin') throw fail(403, 'Only domain admins can manage events.');
  if (Number(user.domain_id) !== Number(domainId)) throw fail(403, 'That event belongs to another domain.');
}
