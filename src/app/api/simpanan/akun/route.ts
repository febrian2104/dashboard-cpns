import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/saved-credentials";
import {
  assertSameOrigin,
  clientIp,
  readSavedBody,
  savedFailure,
  savedJson,
  setSessionCookie,
} from "@/lib/saved-http";
import {
  connectSavedAccount,
  limitAccess,
  SavedError,
  validateInitialIds,
} from "@/lib/saved-server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readSavedBody(request);
    if (body.action !== "create" && body.action !== "connect")
      throw new SavedError(400, "Tindakan tidak valid.");
    if (!process.env.DATABASE_URL?.trim())
      throw new SavedError(
        503,
        "Penyimpanan lintas perangkat belum dikonfigurasi.",
      );
    const initialIds = validateInitialIds(body.initialIds);
    await limitAccess(
      body.action,
      clientIp(request),
      body.action === "create" ? 10 : 30,
      600,
    );
    const { token, ...result } = await connectSavedAccount(
      body.action,
      body.code,
      initialIds,
      request.cookies.get(SESSION_COOKIE)?.value,
    );
    const response = savedJson(
      { configured: true, ...result },
      body.action === "create" ? 201 : 200,
    );
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return savedFailure(error);
  }
}
