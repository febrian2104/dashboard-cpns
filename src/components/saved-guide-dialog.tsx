"use client";

import { useEffect, useRef } from "react";

export function SavedGuideDialog({
  connected,
  returning,
  onClose,
  onConnect,
}: {
  connected: boolean;
  returning: boolean;
  onClose: () => void;
  onConnect: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    const overflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    title.current?.focus({ preventScroll: true });
    return () => {
      element?.close();
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="saved-dialog p-0 open:flex open:flex-col sm:max-w-xl"
      aria-labelledby="saved-guide-title"
      aria-describedby="saved-guide-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            "button:not(:disabled), [tabindex='0']",
          ),
        ];
        const first = controls[0];
        const last = controls.at(-1);
        if (
          event.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === title.current)
        ) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <div className="flex shrink-0 items-start justify-between gap-4 px-5 pt-5 pb-4 sm:px-6 sm:pt-6">
        <h2
          ref={title}
          id="saved-guide-title"
          tabIndex={-1}
          className="text-xl outline-none"
        >
          Kenali simpanan terhubung
        </h2>
        <button
          type="button"
          className="text-button shrink-0 text-sm"
          aria-label="Tutup panduan simpanan"
          onClick={onClose}
        >
          Tutup
        </button>
      </div>
      <div
        role="region"
        aria-label="Langkah penggunaan simpanan terhubung"
        tabIndex={0}
        className="min-h-0 overflow-y-auto px-5 pb-5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-600 sm:px-6"
      >
        <p
          id="saved-guide-description"
          className="text-sm leading-6 text-slate-600"
        >
          Buka pilihan formasi di perangkat lain dengan kode akses pribadi,
          seperti masuk ke akun. Kamu tidak perlu email atau kata sandi.
        </p>
        <ol className="mt-5 list-decimal space-y-4 pl-5 text-sm leading-6 marker:font-semibold marker:text-brand-800">
          <li className="pl-1">
            <h3 className="text-sm">Buat kode akses</h3>
            <p className="text-slate-600">
              Buka menu simpanan, pilih <strong>Buat kode akses baru</strong>,
              lalu salin dan simpan kode yang ditampilkan.
            </p>
          </li>
          <li className="pl-1">
            <h3 className="text-sm">Simpan formasi pilihanmu</h3>
            <p className="text-slate-600">
              Setelah terhubung, tekan <strong>Simpan</strong> pada formasi yang
              ingin dipantau. Pilihanmu tersimpan untuk kode akses itu.
            </p>
          </li>
          <li className="pl-1">
            <h3 className="text-sm">Buka di perangkat lain</h3>
            <p className="text-slate-600">
              Buka menu simpanan di kanan atas, masukkan kode yang sama, lalu
              pilih <strong>Buka simpanan</strong>.
            </p>
          </li>
        </ol>
        <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm leading-6 text-brand-900">
          <p className="font-semibold">Jaga kode aksesmu</p>
          <p className="mt-1">
            Siapa pun yang memegang kode dapat membuka dan mengubah simpananmu.
            Kode hanya ditampilkan selama halaman pembuatannya masih terbuka dan
            tidak dapat dipulihkan lewat email.
          </p>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Tanpa kode akses, pilihan hanya disimpan di browser ini. Jika sudah
          punya simpanan lokal, centang opsi pemindahan saat menghubungkan kode
          untuk membawanya ke simpanan terhubung.
        </p>
      </div>
      <div className="shrink-0 border-t border-slate-200 px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" className="primary flex-1" onClick={onConnect}>
            {returning
              ? "Kembali ke simpanan"
              : connected
                ? "Kelola simpanan"
                : "Hubungkan simpanan"}
          </button>
          {!returning && (
            <button
              type="button"
              className="secondary flex-1"
              onClick={onClose}
            >
              Lihat formasi
            </button>
          )}
        </div>
        {!returning && (
          <p className="mt-3 text-xs leading-5 text-slate-600">
            Panduan dapat dibuka kembali dari menu simpanan.
          </p>
        )}
      </div>
    </dialog>
  );
}
