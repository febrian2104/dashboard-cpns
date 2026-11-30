"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  checkedAt,
  degreeLabel,
  formatNumber,
  formationTypeLabel,
  salaryRange,
} from "@/lib/format";
import type { DetailResponse, FormationSummary } from "@/lib/types";
import { AgencyLogo } from "./agency-logo";

export function DetailPanel({
  formation,
  saved,
  saveDisabled,
  onSave,
  onClose,
}: {
  formation: FormationSummary;
  saved: boolean;
  saveDisabled: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  const [result, setResult] = useState<DetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1279px)");
    const update = () => setMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    if (mobile) {
      dialog.current?.showModal();
      const old = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = old;
        previous?.focus();
      };
    }
    closeButton.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]"))
        onClose();
    };
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      previous?.focus({ preventScroll: true });
    };
  }, [mobile, onClose]);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError(null);
    fetch(`/api/formasi/${encodeURIComponent(formation.id)}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok)
          throw new Error(body.error || "Detail belum dapat dimuat.");
        return body as DetailResponse;
      })
      .then(setResult)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error
              ? reason.message
              : "Detail belum dapat dimuat.",
          );
      });
    return () => controller.abort();
  }, [formation.id, attempt]);

  function trapDialogFocus(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const elements = [
      ...event.currentTarget.querySelectorAll<HTMLElement>(
        "button:not(:disabled), a[href], summary",
      ),
    ].filter((element) => element.getClientRects().length > 0);
    const first = elements[0];
    const last = elements.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  const content = (
    <>
      <div className="detail-bar">
        <span>Detail formasi</span>
        <button
          ref={closeButton}
          className="text-button"
          onClick={onClose}
          aria-label="Tutup detail formasi"
        >
          Tutup <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="detail-scroll">
        <div className="mb-4 flex min-w-0 items-center gap-3">
          <AgencyLogo agency={formation.agency} size="large" />
          <p className="min-w-0 text-sm font-semibold text-brand-700">
            {formation.agency}
          </p>
        </div>
        <h2 id="detail-title">{formation.title}</h2>
        <p className="detail-location">{formation.location}</p>
        <div className="detail-actions">
          <button
            className={saved ? "saved-button" : "primary"}
            onClick={onSave}
            aria-pressed={saved}
            disabled={saveDisabled}
          >
            {saved ? "Tersimpan" : "Simpan formasi"}
          </button>
          <a
            className="secondary"
            href="https://sscasn.bkn.go.id/daftar-formasi/"
            target="_blank"
            rel="noreferrer"
          >
            Buka SSCASN
          </a>
        </div>
        <dl className="detail-facts">
          <div>
            <dt>Kebutuhan</dt>
            <dd>
              {formation.quota === null
                ? "Belum dicantumkan"
                : `${formatNumber(formation.quota)} orang`}
            </dd>
          </div>
          <div>
            <dt>Jenis formasi</dt>
            <dd>{formationTypeLabel(formation.type)}</dd>
          </div>
          <div className="wide">
            <dt>Estimasi gaji</dt>
            <dd>{salaryRange(formation.salaryMin, formation.salaryMax)}</dd>
          </div>
        </dl>
        <p className="salary-note">
          Rentang penghasilan yang dicantumkan SSCASN. Rincian komponen
          mengikuti ketentuan instansi.
        </p>
        {error ? (
          <div className="inline-error" role="alert">
            <p>{error}</p>
            <button
              className="secondary"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Coba muat detail
            </button>
          </div>
        ) : !result ? (
          <div className="detail-loading" role="status">
            Memuat persyaratan dan uraian tugas…
            <div className="loading-line" />
            <div className="loading-line short" />
          </div>
        ) : (
          <>
            {result.meta.stale && (
              <p className="notice">
                Pembaruan sumber belum berhasil. Detail ini berasal dari
                pemeriksaan sebelumnya.
              </p>
            )}
            <section className="detail-section">
              <h3>Kualifikasi pendidikan</h3>
              <div className="degree-tags">
                {formation.degrees.map((degree) => (
                  <span key={degree}>{degreeLabel(degree)}</span>
                ))}
              </div>
              <details>
                <summary>Semua pendidikan yang diterima</summary>
                <p className="preserve-text">{result.data.education}</p>
              </details>
            </section>
            <section className="detail-section">
              <h3>Deskripsi Pekerjaan</h3>
              <p className="preserve-text">
                {result.data.description || "Belum tersedia dari sumber resmi."}
              </p>
            </section>
            <section className="detail-section">
              <h3>Persyaratan Administrasi</h3>
              <p className="section-note">
                Periksa ketentuan setiap dokumen dan pengumuman instansi sebelum
                mendaftar.
              </p>
              {result.data.requirements.length ? (
                <ol className="requirements">
                  {result.data.requirements.map((item) => (
                    <li key={item.id}>
                      <div className="requirement-state">
                        {item.mandatory === true
                          ? "Wajib"
                          : item.mandatory === false
                            ? "Tidak wajib menurut sumber"
                            : "Kewajiban belum dicantumkan"}
                        {item.formationType && (
                          <span> · {item.formationType}</span>
                        )}
                        {item.origin === "portal" && (
                          <span> · Ketentuan portal SSCASN</span>
                        )}
                      </div>
                      <p className="preserve-text">{item.text}</p>
                      {item.condition && (
                        <p className="condition">{item.condition}</p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p>Belum tersedia dari sumber resmi.</p>
              )}
            </section>
            <section className="detail-section">
              <h3>Informasi lainnya</h3>
              <dl className="other-facts">
                <div>
                  <dt>Seleksi</dt>
                  <dd>{result.data.event || "Belum dicantumkan"}</dd>
                </div>
                <div>
                  <dt>Rentang usia</dt>
                  <dd>
                    {result.data.ageMin === null && result.data.ageMax === null
                      ? "Belum dicantumkan"
                      : result.data.ageMin !== null &&
                          result.data.ageMax !== null
                        ? `${result.data.ageMin} – ${result.data.ageMax} tahun`
                        : result.data.ageMin !== null
                          ? `Minimal ${result.data.ageMin} tahun`
                          : `Maksimal ${result.data.ageMax} tahun`}
                  </dd>
                </div>
              </dl>
            </section>
            <p className="detail-source">
              Diperiksa {checkedAt(result.meta.fetchedAt)}. Informasi ini
              membantu pencarian; kesesuaian pendidikan dan syarat tetap perlu
              diperiksa di SSCASN serta pengumuman instansi.
            </p>
          </>
        )}
      </div>
    </>
  );

  return mobile ? (
    <dialog
      ref={dialog}
      className="detail-dialog"
      aria-labelledby="detail-title"
      onKeyDown={trapDialogFocus}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {content}
    </dialog>
  ) : (
    <aside className="detail-panel" aria-labelledby="detail-title">
      {content}
    </aside>
  );
}
