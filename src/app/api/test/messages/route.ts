import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ message: 'GET works' });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return NextResponse.json({ message: 'POST works', received: body });
  } catch (error) {
    return NextResponse.json({ error: 'POST failed' }, { status: 500 });
  }
}
