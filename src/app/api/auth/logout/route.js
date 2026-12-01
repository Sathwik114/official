import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const response = NextResponse.json(
      { message: 'Logged out successfully' },
      { status: 200 }
    );

    const requestUrl = new URL(request.url);
    const secureCookie = requestUrl.protocol === 'https:' && process.env.NODE_ENV === 'production';

    // Clear the auth cookie by setting maxAge to 0 and path to '/'
    response.cookies.set({
      name: 'auth_token',
      value: '',
      httpOnly: true,
      secure: secureCookie,
      sameSite: 'lax',
      path: '/',
      maxAge: 0
    });

    return response;
  } catch (error) {
    console.error('Logout error:', error);
    return NextResponse.json(
      { error: 'An error occurred during logout' },
      { status: 500 }
    );
  }
}
