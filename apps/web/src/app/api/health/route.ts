import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ status: 'ok', uptimeSec: Math.round(process.uptime()) }, { status: 200 });
}
