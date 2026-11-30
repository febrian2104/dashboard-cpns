import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/saved-credentials";
import {
  assertSameOrigin,
  readSavedBody,
  savedFailure,
  savedJson,
  setSessionCookie,
} from "@/lib/saved-http";
import {
  getSavedIds,
  getSessionAccount,
  limitAccess,
  revokeSession,
  SavedError,
  setSavedFormation,
  validateFormationId,
} from "@/lib/saved-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const configured = Boolean(process.env.DATABASE_URL?.trim());
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const account = configured ? await getSessionAccount(token) : null;
    const response = savedJson({
      configured,
      account,
      savedIds: account ? await getSavedIds(account.id) : [],
    });
    return response;
  } catch (error) {
    return savedFailure(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readSavedBody(request);
    if (
      !validateFormationId(body.formationId) ||
      typeof body.saved !== "boolean"
    )
      throw new SavedError(400, "Formasi atau status simpanan tidak valid.");
    const account = await getSessionAccount(
      request.cookies.get(SESSION_COOKIE)?.value,
    );
    if (!account)
      throw new SavedError(
        401,
        "Sesi berakhir. Masukkan kembali kode akses untuk melanjutkan.",
      );
    if (
      body.expectedAccountId !== undefined &&
      body.expectedAccountId !== account.id
    ) {
      throw new SavedError(
        409,
        "Simpanan aktif berubah di tab lain. Muat ulang simpanan sebelum melanjutkan.",
      );
    }
    await limitAccess("save", account.id, 300, 600);
    await setSavedFormation(account.id, body.formationId, body.saved);
    return savedJson({ formationId: body.formationId, saved: body.saved });
  } catch (error) {
    return savedFailure(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await revokeSession(request.cookies.get(SESSION_COOKIE)?.value);
    const response = savedJson({
      configured: Boolean(process.env.DATABASE_URL?.trim()),
      account: null,
      savedIds: [],
    });
    setSessionCookie(response, "", 0);
    return response;
  } catch (error) {
    return savedFailure(error);
  }
}
