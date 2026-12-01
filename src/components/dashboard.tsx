"use client";

import {
  Fragment,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DetailPanel } from "./detail-panel";
import { AgencyLogo } from "./agency-logo";
import { SavedAccess } from "./saved-access";
import { useSavedFormations } from "./use-saved-formations";
import {
  checkedAt,
  degreeLabel,
  formatNumber,
  formationTypeLabel,
  salaryRange,
} from "@/lib/format";
import { DEGREES, type FormationsResponse } from "@/lib/types";

const PAGE_SIZE = 12;
const EMPTY_FILTERS = {
  q: "",
  degree: "",
  agency: "",
  year: "",
  salary: "",
  sort: "quota",
};
type Filters = typeof EMPTY_FILTERS;

export function Dashboard() {
  const [response, setResponse] = useState<FormationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const savedState = useSavedFormations();
  const { saved, storageError, toggleSave } = savedState;
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [yearInitialized, setYearInitialized] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const lastFetchedAt = useRef<string | null>(null);
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  const query = useDeferredValue(filters.q);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45_000);
    setLoading(true);
    setError(null);
    setRefreshMessage(null);
    fetch("/api/formasi", {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (result) => {
        const body = await result.json().catch(() => null);
        if (!result.ok)
          throw new Error(
            body?.error ||
              `Server belum dapat memuat data formasi (HTTP ${result.status}). Coba kembali dalam satu menit.`,
          );
        if (!body || !Array.isArray(body.data) || !body.meta)
          throw new Error(
            "Respons data formasi tidak dikenali. Muat ulang halaman lalu coba kembali.",
          );
        return body as FormationsResponse;
      })
      .then((result) => {
        if (cancelled || timedOut) return;
        if (retry > 0 && !result.meta.stale) {
          setRefreshMessage(
            lastFetchedAt.current === result.meta.fetchedAt
              ? `Masih menggunakan data pemeriksaan ${checkedAt(result.meta.fetchedAt)}. Pemeriksaan sumber berikutnya tersedia setelah ${checkedAt(result.meta.recheckAfter)}.`
              : `Data sumber berhasil diperbarui pada ${checkedAt(result.meta.fetchedAt)}.`,
          );
        }
        lastFetchedAt.current = result.meta.fetchedAt;
        setResponse(result);
        setSelectedId((id) =>
          result.data.some((row) => row.id === id) ? id : null,
        );
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(
            timedOut
              ? "Server terlalu lama merespons. Coba kembali dalam satu menit."
              : reason instanceof Error
                ? reason.message
                : "Data formasi belum dapat dimuat.",
          );
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [retry]);

  const rows = response?.data ?? [];
  const years = useMemo(
    () =>
      [
        ...new Set(
          rows.flatMap((row) => (row.year === null ? [] : [row.year])),
        ),
      ].sort((a, b) => b - a),
    [rows],
  );
  const agencies = useMemo(
    () =>
      [...new Set(rows.map((row) => row.agency))].sort((a, b) =>
        a.localeCompare(b, "id"),
      ),
    [rows],
  );

  useEffect(() => {
    if (!yearInitialized && response) {
      if (years.length)
        setFilters((value) => ({ ...value, year: String(years[0]) }));
      setYearInitialized(true);
    }
  }, [response, years, yearInitialized]);

  function changeFilter(key: keyof Filters, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }

  const filtered = useMemo(() => {
    const words = query
      .toLocaleLowerCase("id")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return rows
      .filter((row) => {
        const haystack =
          `${row.title} ${row.agency} ${row.location}`.toLocaleLowerCase("id");
        return (
          (!savedOnly || saved.includes(row.id)) &&
          (!filters.degree ||
            row.degrees.some((degree) => degree === filters.degree)) &&
          (!filters.agency || row.agency === filters.agency) &&
          (!filters.year || String(row.year) === filters.year) &&
          (!filters.salary ||
            (row.salaryMax ?? row.salaryMin ?? -1) >= Number(filters.salary)) &&
          words.every((word) => haystack.includes(word))
        );
      })
      .sort((a, b) => {
        const fallback =
          a.agency.localeCompare(b.agency, "id") ||
          a.title.localeCompare(b.title, "id") ||
          a.id.localeCompare(b.id);
        if (filters.sort === "quota")
          return (b.quota ?? -1) - (a.quota ?? -1) || fallback;
        if (filters.sort === "salary")
          return (
            (b.salaryMax ?? b.salaryMin ?? -1) -
              (a.salaryMax ?? a.salaryMin ?? -1) || fallback
          );
        return fallback;
      });
  }, [rows, query, filters, savedOnly, saved]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const selected = rows.find((row) => row.id === selectedId);
  const quota = filtered.reduce((sum, row) => sum + (row.quota ?? 0), 0);
  const missingQuota = filtered.some((row) => row.quota === null);
  const agencyCount = new Set(filtered.map((row) => row.agency)).size;
  const availableSaved = rows.filter((row) => saved.includes(row.id)).length;
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => key !== "sort" && value,
  ).length;

  const closeDetail = useCallback(() => {
    setSelectedId(null);
    requestAnimationFrame(() =>
      detailTrigger.current?.focus({ preventScroll: true }),
    );
  }, []);

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  }

  return (
    <>
      <a className="skip-link" href="#main">
        Lewati ke daftar formasi
      </a>
      <header className="site-header">
        <div className="header-inner">
          <a className="wordmark" href="/">
            Formasi <span>CPNS</span>
          </a>
          <nav
            aria-label="Sumber dan simpanan"
            className="flex items-center gap-4"
          >
            <a
              className="hidden sm:inline-flex"
              href="https://sscasn.bkn.go.id/daftar-formasi/"
              target="_blank"
              rel="noreferrer"
            >
              Sumber resmi SSCASN
            </a>
            <SavedAccess state={savedState} />
          </nav>
        </div>
      </header>
      <main id="main" className="dashboard">
        <div className="intro">
          <div>
            <p className="context-label">Pemantauan formasi CPNS</p>
            <h1>Formasi CPNS</h1>
            <p className="intro-copy">
              Untuk{" "}
              {DEGREES.map((degree, index) => (
                <Fragment key={degree}>
                  {index > 0 &&
                    (index === DEGREES.length - 1 ? ", dan " : ", ")}
                  <strong>{degreeLabel(degree)}</strong>
                </Fragment>
              ))}
              .
              <br />
              Hanya formasi Umum yang ditampilkan.
            </p>
          </div>
          <div className="source-box">
            <span className="source-label">Data dari SSCASN BKN</span>
            <p>
              {response
                ? `Diperiksa ${checkedAt(response.meta.fetchedAt)}`
                : loading
                  ? "Menghubungkan ke sumber resmi…"
                  : "Data belum tersedia"}
            </p>
            <button
              className="primary w-full sm:w-auto"
              disabled={loading}
              onClick={() => setRetry((n) => n + 1)}
            >
              {loading
                ? response
                  ? "Memeriksa…"
                  : "Memuat data…"
                : "Periksa pembaruan"}
            </button>
            <span className="cache-note">
              Sumber diperiksa setiap 15 menit saat diminta.
            </span>
          </div>
        </div>
        {refreshMessage && (
          <p className="notice" role="status">
            {refreshMessage}
          </p>
        )}
        {savedState.error && (
          <div
            className="notice flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <span>{savedState.error}</span>
            <button
              type="button"
              className="text-button"
              onClick={() => void savedState.refresh()}
            >
              Coba muat simpanan
            </button>
          </div>
        )}
        {storageError && (
          <p className="notice" role="status">
            {savedState.account
              ? "Penyimpanan lokal browser tidak dapat diperbarui. Simpanan terhubung tetap berada di database."
              : "Penyimpanan browser tidak tersedia. Formasi tersimpan hanya bertahan selama halaman ini dibuka."}
          </p>
        )}
        {response?.meta.stale && (
          <p className="notice" role="status">
            Sumber belum dapat diperbarui. Menampilkan data pemeriksaan{" "}
            {checkedAt(response.meta.fetchedAt)}.
          </p>
        )}
        {error && (
          <div className="error-banner" role="alert">
            <div>
              <strong>
                {response
                  ? "Pembaruan belum berhasil"
                  : "Belum dapat terhubung ke SSCASN"}
              </strong>
              <p>
                {error}
                {response && " Daftar sebelumnya tetap ditampilkan."}
              </p>
            </div>
            <button
              className="secondary"
              disabled={loading}
              onClick={() => setRetry((n) => n + 1)}
            >
              Coba kembali
            </button>
          </div>
        )}
        <section
          className="metrics"
          aria-label="Ringkasan hasil filter"
          aria-busy={loading && !response}
        >
          <div>
            <span className="metric-number">
              {response ? formatNumber(filtered.length) : "…"}
            </span>
            <span className="metric-label">Lowongan sesuai filter</span>
          </div>
          <div>
            <span className="metric-number">
              {response ? formatNumber(quota) : "…"}
              {missingQuota && <small>+</small>}
            </span>
            <span className="metric-label">
              Total kebutuhan{missingQuota ? " yang dicantumkan" : " orang"}
            </span>
          </div>
          <div>
            <span className="metric-number">
              {response ? formatNumber(agencyCount) : "…"}
            </span>
            <span className="metric-label">Instansi membuka formasi</span>
          </div>
          <p className="metric-explainer">
            Satu lowongan dapat memiliki beberapa kursi.
            <br />
            Angka mengikuti filter yang kamu pilih.
          </p>
        </section>
        <section className="filter-panel" aria-label="Filter formasi">
          <div className="filter-heading">
            <h2>Saring pilihanmu</h2>
            <button
              className="text-button"
              onClick={resetFilters}
              disabled={!activeFilters && filters.sort === EMPTY_FILTERS.sort}
            >
              Reset filter
            </button>
          </div>
          <div className="filters">
            <div className="field search-field">
              <label htmlFor="search">
                Cari jabatan, instansi, atau penempatan
              </label>
              <input
                id="search"
                type="search"
                placeholder="Contoh: pranata komputer, Jakarta"
                value={filters.q}
                onChange={(e) => changeFilter("q", e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="degree">Program studi</label>
              <select
                id="degree"
                value={filters.degree}
                onChange={(e) => changeFilter("degree", e.target.value)}
              >
                <option value="">Semua program studi</option>
                {DEGREES.map((degree) => (
                  <option key={degree} value={degree}>
                    {degreeLabel(degree)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="year">Tahun seleksi</label>
              <select
                id="year"
                value={filters.year}
                onChange={(e) => changeFilter("year", e.target.value)}
              >
                <option value="">Semua tahun</option>
                {years.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </div>
            <div className="field sm:col-span-2">
              <label htmlFor="agency">Instansi</label>
              <select
                id="agency"
                value={filters.agency}
                onChange={(e) => changeFilter("agency", e.target.value)}
              >
                <option value="">Semua instansi</option>
                {agencies.map((agency) => (
                  <option key={agency}>{agency}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="salary">Batas atas estimasi gaji</label>
              <select
                id="salary"
                value={filters.salary}
                onChange={(e) => changeFilter("salary", e.target.value)}
              >
                <option value="">Semua rentang gaji</option>
                <option value="5000000">Minimal Rp5 juta</option>
                <option value="10000000">Minimal Rp10 juta</option>
                <option value="15000000">Minimal Rp15 juta</option>
              </select>
            </div>
          </div>
        </section>
        <div className={`workspace${selected ? " has-detail" : ""}`}>
          <section
            className="results"
            aria-labelledby="results-title"
            aria-busy={loading}
          >
            <div className="results-toolbar">
              <div
                className="view-buttons"
                role="group"
                aria-label="Daftar yang ditampilkan"
              >
                <button
                  aria-pressed={!savedOnly}
                  className={!savedOnly ? "view-active" : ""}
                  onClick={() => {
                    setSavedOnly(false);
                    setPage(1);
                  }}
                >
                  Semua formasi
                </button>
                <button
                  aria-pressed={savedOnly}
                  className={savedOnly ? "view-active" : ""}
                  onClick={() => {
                    setSavedOnly(true);
                    setPage(1);
                  }}
                >
                  Tersimpan <span>{availableSaved}</span>
                </button>
              </div>
              <div className="sort-field">
                <label htmlFor="sort">Urutkan</label>
                <select
                  id="sort"
                  value={filters.sort}
                  onChange={(e) => changeFilter("sort", e.target.value)}
                >
                  <option value="agency">Instansi A–Z</option>
                  <option value="quota">Kebutuhan terbanyak</option>
                  <option value="salary">Estimasi gaji tertinggi</option>
                </select>
              </div>
            </div>
            <div className="results-heading">
              <h2 id="results-title">
                {savedOnly ? "Formasi tersimpan" : "Daftar formasi"}
              </h2>
              <span role="status" aria-live="polite">
                {response
                  ? `${formatNumber(filtered.length)} lowongan ditemukan`
                  : "Menunggu data sumber"}
              </span>
            </div>
            {loading && !response ? (
              <div className="list-state" role="status">
                <div className="loader" />
                <h3>Mengambil data formasi</h3>
                <p>
                  Menyiapkan pilihan untuk {DEGREES.length} program studi dari
                  SSCASN.
                </p>
              </div>
            ) : !response ? (
              <div className="list-state">
                <h3>Data belum tersedia</h3>
                <p>
                  Gunakan tombol coba kembali atau lihat daftar di sumber resmi.
                </p>
                <a
                  className="primary"
                  href="https://sscasn.bkn.go.id/daftar-formasi/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Lihat formasi di SSCASN
                </a>
              </div>
            ) : !visible.length ? (
              <div className="list-state">
                <span className="empty-symbol" aria-hidden="true">
                  ∅
                </span>
                <h3>
                  {savedOnly && !availableSaved
                    ? "Belum ada formasi tersimpan"
                    : "Belum ada formasi yang cocok"}
                </h3>
                <p>
                  {savedOnly && !availableSaved
                    ? "Tekan Simpan pada lowongan yang ingin kamu pertimbangkan."
                    : "Coba kata pencarian lain atau perluas filter untuk melihat pilihan."}
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    resetFilters();
                    if (savedOnly && !availableSaved) setSavedOnly(false);
                  }}
                >
                  {savedOnly && !availableSaved
                    ? "Lihat semua formasi"
                    : "Reset semua filter"}
                </button>
              </div>
            ) : (
              <>
                <table className="formations-table">
                  <caption className="sr-only">
                    Daftar formasi CPNS sesuai filter, termasuk instansi,
                    penempatan, jenis formasi, jumlah kebutuhan, dan estimasi
                    gaji.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Jabatan & instansi</th>
                      <th scope="col" className="location-cell">
                        Penempatan
                      </th>
                      <th scope="col">Formasi & kebutuhan</th>
                      <th scope="col">Estimasi gaji</th>
                      <th scope="col">
                        <span className="sr-only">Tindakan</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => (
                      <tr
                        key={row.id}
                        className={selectedId === row.id ? "selected-row" : ""}
                      >
                        <td className="job-cell">
                          <button
                            className="job-link"
                            aria-expanded={selectedId === row.id}
                            onClick={(event) => {
                              detailTrigger.current = event.currentTarget;
                              setSelectedId(row.id);
                            }}
                          >
                            {row.title}
                          </button>
                          <div className="mt-2 flex min-w-0 items-center gap-2.5">
                            <AgencyLogo agency={row.agency} />
                            <p className="agency-name">{row.agency}</p>
                          </div>
                          <div className="row-degrees">
                            {row.degrees.map((degree) => (
                              <span key={degree}>{degreeLabel(degree)}</span>
                            ))}
                          </div>
                        </td>
                        <td className="location-cell" data-label="Penempatan">
                          {row.location}
                        </td>
                        <td data-label="Formasi & kebutuhan">
                          <span className="formation-type">
                            {formationTypeLabel(row.type)}
                          </span>
                          <p className="quota-count">
                            {row.quota === null ? (
                              "Kuota belum dicantumkan"
                            ) : (
                              <>
                                <strong>{formatNumber(row.quota)}</strong>{" "}
                                kebutuhan
                              </>
                            )}
                          </p>
                        </td>
                        <td className="salary-cell" data-label="Estimasi gaji">
                          {salaryRange(row.salaryMin, row.salaryMax)}
                        </td>
                        <td className="row-action">
                          <button
                            className={
                              saved.includes(row.id)
                                ? "bookmark is-saved"
                                : "bookmark"
                            }
                            aria-label={`${saved.includes(row.id) ? "Hapus simpanan" : "Simpan"}: ${row.title}, ${row.location}`}
                            aria-pressed={saved.includes(row.id)}
                            disabled={!savedState.ready || savedState.busy}
                            onClick={() => toggleSave(row.id)}
                          >
                            {saved.includes(row.id) ? "Tersimpan" : "Simpan"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="pagination">
                  <p>
                    {formatNumber((currentPage - 1) * PAGE_SIZE + 1)}–
                    {formatNumber(
                      Math.min(currentPage * PAGE_SIZE, filtered.length),
                    )}{" "}
                    dari {formatNumber(filtered.length)} lowongan
                  </p>
                  <div>
                    <button
                      className="secondary"
                      disabled={currentPage === 1}
                      onClick={() => setPage(currentPage - 1)}
                      aria-label="Halaman sebelumnya"
                    >
                      Sebelumnya
                    </button>
                    <span aria-live="polite">
                      {currentPage} / {pageCount}
                    </span>
                    <button
                      className="secondary"
                      disabled={currentPage === pageCount}
                      onClick={() => setPage(currentPage + 1)}
                      aria-label="Halaman berikutnya"
                    >
                      Berikutnya
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
          {selected && (
            <DetailPanel
              key={`${selected.id}:${response?.meta.fetchedAt}`}
              formation={selected}
              saved={saved.includes(selected.id)}
              saveDisabled={!savedState.ready || savedState.busy}
              onSave={() => toggleSave(selected.id)}
              onClose={closeDetail}
            />
          )}
        </div>
        <p className="eligibility-note">
          Nama program studi dicocokkan dengan kualifikasi yang tertulis.
          Dashboard tidak menyimpulkan kesetaraan jurusan atau status
          pendaftaran. Cocokkan kembali dengan ijazah dan pengumuman instansi.
        </p>
      </main>
      <footer className="site-footer">
        <span>Formasi CPNS</span>
        <p>
          Alat bantu pemantauan independen. Data bersumber dari{" "}
          <a
            href="https://sscasn.bkn.go.id/daftar-formasi/"
            target="_blank"
            rel="noreferrer"
          >
            SSCASN BKN
          </a>
          .
        </p>
        <span>
          {savedState.account
            ? "Simpanan terhubung tersimpan di database."
            : "Simpanan tersimpan di browser ini."}
        </span>
        <a
          href="https://devbyte-mu.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-medium"
          aria-label="Dibuat oleh devbyte (terbuka di tab baru)"
        >
          Dibuat oleh <span className="ml-1 font-semibold">devbyte</span>
        </a>
      </footer>
    </>
  );
}
