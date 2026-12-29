/**
 * Serves a web-sized copy of an old raw PNG upload for the splash.
 *
 * Uploads are now stored as WebP at most 1920px wide, but early ones are the
 * original PNGs at 20 to 35 MB. This gives them the same treatment on the fly.
 * Uploads never change once stored, so the result is cached for good.
 */
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Only our own uploads, so this can't be used as a proxy for anything else.
const IMAGE_HOST = 'portfoliowebsite-images.s3.us-east-1.amazonaws.com';
const FETCH_TIMEOUT_MS = 40_000;
const MAX_BYTES = 60 * 1024 * 1024;

// Matches backend/app/routes/upload.py.
const MAX_WIDTH = 1920;
const QUALITY = 85;

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function GET(request: NextRequest) {
  let target: URL;
  try {
    target = new URL(request.nextUrl.searchParams.get('url') ?? '');
  } catch {
    return fail('malformed url', 400);
  }
  if (target.protocol !== 'https:' || target.host !== IMAGE_HOST || !/\.png$/i.test(target.pathname)) {
    return fail('url not allowed', 400);
  }

  try {
    const upstream = await fetch(`https://${IMAGE_HOST}${target.pathname}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: 'error',
      // Too big for Next's fetch cache; the response below is what gets cached.
      cache: 'no-store',
    });
    if (!upstream.ok) return fail(`upstream ${upstream.status}`, 502);
    if (Number(upstream.headers.get('content-length')) > MAX_BYTES) return fail('image too large', 413);

    const image = await sharp(Buffer.from(await upstream.arrayBuffer()))
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();

    return new NextResponse(new Uint8Array(image), {
      headers: {
        'Content-Type': 'image/webp',
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('[splash-image] Failed to convert image:', error);
    return fail('conversion failed', 502);
  }
}
