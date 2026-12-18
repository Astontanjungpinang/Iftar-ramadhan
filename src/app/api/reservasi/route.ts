import { NextRequest, NextResponse } from 'next/server';

const GAS_URL = process.env.GAS_WEBAPP_URL;

export async function GET(req: NextRequest) {
  if (!GAS_URL) {
    return NextResponse.json(
      { success: false, message: 'GAS_WEBAPP_URL belum diatur di environment variables.' },
      { status: 500 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const targetUrl = new URL(GAS_URL);

    // Teruskan seluruh query params (action, date, month) ke GAS
    searchParams.forEach((value, key) => {
      targetUrl.searchParams.set(key, value);
    });

    const res = await fetch(targetUrl.toString(), {
      method: 'GET',
      cache: 'no-store',
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { success: false, message: 'Respon dari Google Apps Script bukan JSON valid.' },
        { status: 502 }
      );
    }

    return NextResponse.json(data, { status: res.ok ? 200 : 500 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat mengambil data.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!GAS_URL) {
    return NextResponse.json(
      { success: false, message: 'GAS_WEBAPP_URL belum diatur di environment variables.' },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();

    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { success: false, message: 'Respon POST dari Google Apps Script bukan JSON valid.' },
        { status: 502 }
      );
    }

    return NextResponse.json(data, { status: res.ok ? 200 : 500 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan saat mengirim data.';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
