import { NextResponse } from 'next/server';
import * as jose from 'jose';

export async function POST(request) {
  const token = request.cookies.get('auth_token')?.value;
  if (!token || !process.env.JWT_SECRET) {
    return NextResponse.json({ error: 'Session expired' }, { status: 401 });
  }

  const secret = new TextEncoder().encode(process.env.JWT_SECRET);
  let payload;
  try {
    ({ payload } = await jose.jwtVerify(token, secret, { algorithms: ['HS256'] }));
  } catch {
    const response = NextResponse.json({ error: 'Session expired' }, { status: 401 });
    response.cookies.delete('auth_token');
    return response;
  }

  const username = String(payload.username || payload.name || '').trim();
  if (!username) {
    const response = NextResponse.json({ error: 'Session expired' }, { status: 401 });
    response.cookies.delete('auth_token');
    return response;
  }

  const refreshedToken = await new jose.SignJWT({
    id: payload.id,
    username,
    name: String(payload.name || username),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(secret);

  const requestUrl = new URL(request.url);
  const secureCookie = requestUrl.protocol === 'https:' && process.env.NODE_ENV === 'production';
  const response = NextResponse.json({ message: 'Session refreshed' });
  response.cookies.set({
    name: 'auth_token',
    value: refreshedToken,
    httpOnly: true,
    secure: secureCookie,
    sameSite: 'lax',
    path: '/',
    maxAge: 5 * 60,
  });
  return response;
}
