"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MAX_SAVED,
  type SavedAccount,
  type SavedResponse,
} from "@/lib/saved-types";

const BOOKMARK_KEY = "formasi-informatika:saved:v1";

class SavedRequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function requestSaved(
  path = "/api/simpanan",
  method = "GET",
  body?: unknown,
) {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    ...(body === undefined
      ? {}
      : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }),
    signal: AbortSignal.timeout(30_000),
  });
  const result = await response.json();
  if (!response.ok)
    throw new SavedRequestError(
      response.status,
      result.error || "Simpanan belum dapat diakses.",
    );
  return result;
}

function errorMessage(reason: unknown) {
  return reason instanceof SavedRequestError
    ? reason.message
    : "Koneksi simpanan terputus. Periksa internet lalu coba lagi.";
}

export function useSavedFormations() {
  const [guestIds, setGuestIds] = useState<string[]>([]);
  const [cloudIds, setCloudIds] = useState<string[]>([]);
  const [account, setAccount] = useState<SavedAccount | null>(null);
  const [configured, setConfigured] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [accessCode, setAccessCode] = useState<string | null>(null);
  const busyRef = useRef(false);
  const checking = useRef(false);
  const revision = useRef(0);
  const mounted = useRef(false);
  const accountId = useRef<string | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);

  const refresh = useCallback(async () => {
    if (busyRef.current || checking.current) return;
    checking.current = true;
    setSyncing(true);
    const version = revision.current;
    try {
      const result: SavedResponse = await requestSaved();
      if (!mounted.current || version !== revision.current) return;
      setConfigured(result.configured);
      const expired = accountId.current !== null && result.account === null;
      if (accountId.current !== (result.account?.id ?? null))
        setAccessCode(null);
      accountId.current = result.account?.id ?? null;
      setAccount(result.account);
      setCloudIds(result.savedIds);
      setReady(true);
      setError(
        expired
          ? "Sesi berakhir. Masukkan kembali kode akses untuk membuka simpananmu."
          : null,
      );
    } catch (reason) {
      if (mounted.current && version === revision.current)
        setError(errorMessage(reason));
    } finally {
      checking.current = false;
      if (mounted.current) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    try {
      const stored: unknown = JSON.parse(
        localStorage.getItem(BOOKMARK_KEY) || "[]",
      );
      if (Array.isArray(stored))
        setGuestIds([
          ...new Set(
            stored.filter((id): id is string => typeof id === "string"),
          ),
        ]);
    } catch {
      setStorageError(true);
    }
    void refresh();
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("cpns-saved-session");
      channel.current.onmessage = () => void refresh();
    }
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === BOOKMARK_KEY || event.key === null) {
        try {
          const stored: unknown = JSON.parse(
            localStorage.getItem(BOOKMARK_KEY) || "[]",
          );
          if (Array.isArray(stored))
            setGuestIds([
              ...new Set(
                stored.filter((id): id is string => typeof id === "string"),
              ),
            ]);
        } catch {
          setStorageError(true);
        }
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("storage", onStorage);
    return () => {
      mounted.current = false;
      channel.current?.close();
      channel.current = null;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("storage", onStorage);
    };
  }, [refresh]);

  async function connect(
    action: "create" | "connect",
    code: string,
    importLocal: boolean,
  ) {
    if (busyRef.current) return false;
    busyRef.current = true;
    revision.current++;
    setBusy(true);
    try {
      const result: SavedResponse = await requestSaved(
        "/api/simpanan/akun",
        "POST",
        { action, code, initialIds: importLocal ? guestIds : [] },
      );
      setAccount(result.account);
      accountId.current = result.account?.id ?? null;
      setCloudIds(result.savedIds);
      setConfigured(result.configured);
      setAccessCode(result.accessCode ?? null);
      setReady(true);
      setError(null);
      channel.current?.postMessage("session-changed");
      if (importLocal) {
        setGuestIds([]);
        try {
          localStorage.removeItem(BOOKMARK_KEY);
          setStorageError(false);
        } catch {
          setStorageError(true);
        }
      }
      return true;
    } catch (reason) {
      throw new Error(errorMessage(reason));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function disconnect() {
    if (busyRef.current) return;
    busyRef.current = true;
    revision.current++;
    setBusy(true);
    try {
      await requestSaved("/api/simpanan", "DELETE");
      setAccount(null);
      accountId.current = null;
      setCloudIds([]);
      setAccessCode(null);
      setError(null);
      channel.current?.postMessage("session-changed");
    } catch (reason) {
      throw new Error(errorMessage(reason));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function toggleSave(id: string) {
    if (!ready || busyRef.current) return;
    if (!account) {
      const next = guestIds.includes(id)
        ? guestIds.filter((value) => value !== id)
        : [...guestIds, id];
      if (next.length > MAX_SAVED) {
        setError(`Maksimal ${MAX_SAVED} formasi tersimpan.`);
        return;
      }
      setGuestIds(next);
      try {
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
        setStorageError(false);
      } catch {
        setStorageError(true);
      }
      return;
    }
    busyRef.current = true;
    revision.current++;
    setBusy(true);
    const saved = !cloudIds.includes(id);
    try {
      await requestSaved("/api/simpanan", "PUT", {
        formationId: id,
        saved,
        expectedAccountId: account.id,
      });
      setCloudIds((previous) =>
        saved
          ? [...new Set([...previous, id])]
          : previous.filter((value) => value !== id),
      );
      setError(null);
      channel.current?.postMessage("saved-changed");
    } catch (reason) {
      if (reason instanceof SavedRequestError && reason.status === 401) {
        setAccount(null);
        accountId.current = null;
        setCloudIds([]);
        setAccessCode(null);
      }
      setError(errorMessage(reason));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return {
    saved: account ? cloudIds : guestIds,
    guestCount: guestIds.length,
    account,
    configured,
    ready,
    busy,
    syncing,
    error,
    storageError,
    accessCode,
    refresh,
    connect,
    disconnect,
    toggleSave,
  };
}
