"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <main className="fatal">
      <h1>Dashboard belum dapat ditampilkan</h1>
      <p>Coba muat ulang untuk membuka daftar formasi.</p>
      <button className="primary" onClick={reset}>
        Coba kembali
      </button>
    </main>
  );
}
