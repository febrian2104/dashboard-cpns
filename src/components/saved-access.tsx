"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { useSavedFormations } from "./use-saved-formations";
import { SavedGuideDialog } from "./saved-guide-dialog";

type SavedState = ReturnType<typeof useSavedFormations>;
const GUIDE_KEY = "formasi-cpns:saved-guide:v1";

export function SavedAccess({ state }: { state: SavedState }) {
  const [view, setView] = useState<"welcome" | "guide" | "access" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem(GUIDE_KEY) === "seen") return;
    } catch {
      // Panduan tetap tersedia ketika penyimpanan browser diblokir.
    }
    setView((current) => current ?? "welcome");
  }, []);

  function rememberGuide() {
    try {
      localStorage.setItem(GUIDE_KEY, "seen");
    } catch {
      // Kegagalan menyimpan penanda tidak menghalangi penutupan panduan.
    }
  }

  function closeGuide() {
    rememberGuide();
    if (view === "guide") setView("access");
    else closeAccess();
  }

  function closeAccess() {
    setView(null);
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="secondary whitespace-nowrap text-sm"
        aria-label={
          state.account ? "Kelola simpanan terhubung" : "Hubungkan simpanan"
        }
        onClick={() => setView("access")}
      >
        <span className="sm:hidden">
          {state.account ? "Terhubung" : "Kode akses"}
        </span>
        <span className="hidden sm:inline">
          {state.account ? "Simpanan terhubung" : "Hubungkan simpanan"}
        </span>
      </button>
      {view === "access" && (
        <SavedDialog
          state={state}
          onClose={closeAccess}
          onGuide={() => setView("guide")}
        />
      )}
      {(view === "welcome" || view === "guide") && (
        <SavedGuideDialog
          connected={Boolean(state.account)}
          returning={view === "guide"}
          onClose={closeGuide}
          onConnect={() => {
            rememberGuide();
            setView("access");
          }}
        />
      )}
    </>
  );
}

function SavedDialog({
  state,
  onClose,
  onGuide,
}: {
  state: SavedState;
  onClose: () => void;
  onGuide: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [importLocal, setImportLocal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);

  async function connect(action: "create" | "connect") {
    setError(null);
    try {
      const connected = await state.connect(action, code, importLocal);
      setCode("");
      if (connected && action === "connect") onClose();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Simpanan belum dapat dihubungkan.",
      );
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await connect("connect");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(state.accessCode!);
      setCopied(true);
    } catch {
      setError(
        "Penyalinan otomatis tidak tersedia. Pilih dan salin kode secara manual.",
      );
    }
  }

  async function disconnect() {
    setError(null);
    try {
      await state.disconnect();
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Perangkat belum dapat dilepaskan.",
      );
    }
  }

  return (
    <dialog
      ref={dialog}
      className="saved-dialog"
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), textarea, a[href]",
          ),
        ].filter((element) => element.getClientRects().length > 0);
        const first = controls[0];
        const last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      aria-labelledby="saved-access-title"
      aria-describedby="saved-access-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id="saved-access-title" className="text-xl">
          {state.account
            ? "Simpananmu terhubung"
            : "Buka simpanan di perangkat lain"}
        </h2>
        <button
          type="button"
          className="shrink-0 text-sm font-semibold text-slate-600"
          aria-label="Tutup pengaturan simpanan"
          onClick={onClose}
        >
          Tutup
        </button>
      </div>
      <p id="saved-access-description" className="mt-2 text-sm text-slate-600">
        {state.account
          ? `ID simpanan ${state.account.label}. Perubahan disimpan ke database untuk simpanan ini.`
          : "Gunakan kode akses yang sama untuk membuka formasi tersimpan dari perangkat mana pun."}
      </p>
      <button
        type="button"
        className="text-button mt-3 text-sm"
        disabled={state.busy}
        onClick={onGuide}
      >
        Panduan simpanan terhubung
      </button>
      {(error || state.error) && (
        <p className="notice mt-4" role="alert">
          {error || state.error}
        </p>
      )}
      {!state.ready || !state.configured ? (
        <div className="mt-6 space-y-4">
          <p className="text-sm text-slate-600">
            {state.syncing
              ? "Memeriksa koneksi simpanan…"
              : !state.ready
                ? "Status koneksi simpanan belum tersedia."
                : "Penyimpanan lintas perangkat belum dikonfigurasi. Kamu tetap dapat menyimpan di browser ini."}
          </p>
          <button
            type="button"
            className="secondary"
            disabled={state.syncing}
            onClick={() => void state.refresh()}
          >
            {state.syncing ? "Memeriksa…" : "Periksa koneksi simpanan"}
          </button>
        </div>
      ) : state.account ? (
        <div className="mt-6 space-y-5">
          {state.accessCode && (
            <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
              <label
                htmlFor="created-access-code"
                className="block text-sm font-semibold text-brand-900"
              >
                Simpan kode akses ini
              </label>
              <input
                id="created-access-code"
                type="text"
                readOnly
                value={state.accessCode}
                spellCheck={false}
                className="mt-2 block w-full rounded-lg border border-brand-200 bg-white p-3 font-mono text-sm leading-6 text-slate-900"
              />
              <button
                type="button"
                className="secondary mt-3"
                onClick={() => void copy()}
              >
                {copied ? "Kode sudah disalin" : "Salin kode akses"}
              </button>
              <p className="mt-3 text-sm leading-6 text-brand-900">
                Kode hanya ditampilkan selama halaman ini masih terbuka. Simpan
                di tempat pribadi; siapa pun yang memegangnya bisa membuka dan
                mengubah simpananmu.
              </p>
            </div>
          )}
          <p className="text-sm text-slate-600">
            Masukkan kode aksesmu di perangkat lain. Jika kode hilang setelah
            halaman ditutup, kode tidak dapat dipulihkan lewat email.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="secondary"
              disabled={state.busy || state.syncing}
              onClick={() => void state.refresh()}
            >
              {state.syncing ? "Memuat simpanan…" : "Muat ulang simpanan"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={state.busy}
              onClick={() => void disconnect()}
            >
              {state.busy ? "Memproses…" : "Lepaskan perangkat ini"}
            </button>
          </div>
          <p className="text-xs leading-5 text-slate-600">
            Melepaskan perangkat tidak menghapus simpanan di database atau
            mengeluarkan perangkat lain.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          <form onSubmit={(event) => void submit(event)} className="space-y-3">
            <label
              htmlFor="saved-access-code"
              className="block text-sm font-semibold"
            >
              Sudah punya kode akses?
            </label>
            <input
              id="saved-access-code"
              type={showCode ? "text" : "password"}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder="CPNS-A1B2C3D4"
              maxLength={100}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              required
              disabled={state.busy}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 font-mono text-sm"
            />
            <button
              type="button"
              className="text-button text-sm"
              onClick={() => setShowCode(!showCode)}
              aria-pressed={showCode}
            >
              {showCode ? "Sembunyikan kode" : "Tampilkan kode"}
            </button>
            {state.guestCount > 0 && (
              <label className="flex items-start gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={importLocal}
                  onChange={(event) => setImportLocal(event.target.checked)}
                  disabled={state.busy}
                  className="mt-1 size-4 shrink-0 accent-brand-700"
                />
                <span>
                  Pindahkan {state.guestCount} simpanan browser ini ke simpanan
                  yang dihubungkan.
                </span>
              </label>
            )}
            <button
              type="submit"
              className="primary w-full"
              disabled={state.busy}
            >
              {state.busy ? "Menghubungkan…" : "Buka simpanan"}
            </button>
          </form>
          <div className="border-t border-slate-200 pt-5">
            <h3>Belum punya kode?</h3>
            <p className="mt-1 text-sm text-slate-600">
              Buat simpanan baru, lalu simpan kode rahasianya. Tidak memerlukan
              email atau kata sandi.
            </p>
            <button
              type="button"
              className="secondary mt-3 w-full"
              disabled={state.busy}
              onClick={() => void connect("create")}
            >
              Buat kode akses baru
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
