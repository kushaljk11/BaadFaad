/**
 * @fileoverview 404 page for unknown routes.
 * @module pages/NotFound
 */
import { Link } from "react-router-dom";
import { FaArrowLeft, FaReceipt } from "react-icons/fa";

export default function NotFound() {
  const isLoggedIn = Boolean(localStorage.getItem("token"));
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-100 px-6">
      <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
          <FaReceipt className="text-2xl" aria-hidden="true" />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-emerald-800">Error 404</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">This page went Dutch</h1>
        <p className="mt-2 text-sm text-slate-500">
          The link may be broken or the split may have moved. Let&apos;s get you back to settling up.
        </p>
        <Link
          to={isLoggedIn ? "/dashboard" : "/"}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <FaArrowLeft className="text-xs" aria-hidden="true" />
          {isLoggedIn ? "Back to dashboard" : "Back to home"}
        </Link>
      </div>
    </main>
  );
}
