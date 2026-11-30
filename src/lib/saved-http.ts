import "server-only";

import { NextResponse, type NextRequest } from "next/server";
import { SavedError } from "./saved-server";
import { SESSION_COOKIE, SESSION_SECONDS } from "./saved-credentials";

export function savedJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

export function assertSameOrigin(request: NextRequest) {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const protocol =
    request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ??
    url.protocol.slice(0, -1);
  if (
    request.headers.get("origin") !== `${protocol}://${host}` ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    throw new SavedError(
      403,
      "Permintaan harus berasal dari halaman dashboard ini.",
    );
  }
}

export async function readSavedBody(
  request: NextRequest,
): Promise<Record<string, unknown>> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  ) {
    throw new SavedError(415, "Format permintaan harus JSON.");
  }
  if (Number(request.headers.get("content-length")) > 1_048_576) {
    throw new SavedError(413, "Ukuran permintaan terlalu besar.");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new SavedError(400, "Permintaan kosong.");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 1_048_576) {
      await reader.cancel();
      throw new SavedError(413, "Ukuran permintaan terlalu besar.");
    }
    chunks.push(value);
  }
  try {
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw new Error();
    return body;
  } catch {
    throw new SavedError(400, "Permintaan tidak valid.");
  }
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  maxAge = SESSION_SECONDS,
) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  });
}

export function savedFailure(error: unknown) {
  const response = savedJson(
    {
      error:
        error instanceof SavedError
          ? error.message
          : "Simpanan belum dapat diakses. Periksa koneksi lalu coba lagi.",
    },
    error instanceof SavedError ? error.status : 503,
  );
  if (error instanceof SavedError && error.status === 429)
    response.headers.set("Retry-After", "600");
  return response;
}

export function clientIp(request: NextRequest) {
  return (
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for") ??
    "local"
  )
    .split(",")[0]
    .trim()
    .slice(0, 100);
}
