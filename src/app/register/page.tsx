"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

type FieldErrors = Partial<Record<"name" | "email" | "password", string[]>>;

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: normalizedEmail,
          password,
        }),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: { message?: string; details?: FieldErrors };
      } | null;

      if (!res.ok) {
        if (payload?.error?.details) {
          setFieldErrors(payload.error.details);
        }
        setError(payload?.error?.message ?? "Gagal mendaftar. Periksa datamu.");
        return;
      }

      const signInResult = await signIn("credentials", {
        email: normalizedEmail,
        password,
        redirect: false,
      });

      if (!signInResult || signInResult.error) {
        router.push("/login");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center bg-[#f7f8f6] px-4 py-10 dark:bg-[#0d1210]">
      <div className="w-full max-w-md rounded-2xl border border-[#e2e7e2] bg-white p-6 shadow-xs sm:p-8 dark:border-[#24302b] dark:bg-[#141b18]">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3c-4.5 2-7 6-7 10.5C5 17.5 8 20.5 12 21c4-.5 7-3.5 7-7.5C19 9 16.5 5 12 3Z" />
              <path d="M12 8v10" />
            </svg>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Buat Akun Selaras
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Mulai ruang jurnal pribadimu dengan tenang dan terstruktur.
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Nama
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap atau panggilan"
              className="w-full rounded-xl border border-[#e2e7e2] bg-[#f7f8f6] px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white dark:border-[#24302b] dark:bg-[#0d1210] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-emerald-500"
            />
            {fieldErrors.name?.[0] ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.name[0]}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="w-full rounded-xl border border-[#e2e7e2] bg-[#f7f8f6] px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white dark:border-[#24302b] dark:bg-[#0d1210] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-emerald-500"
            />
            {fieldErrors.email?.[0] ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.email[0]}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-stone-700 dark:text-stone-300"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="w-full rounded-xl border border-[#e2e7e2] bg-[#f7f8f6] px-3.5 py-2.5 text-sm text-stone-900 outline-none transition-colors placeholder:text-stone-400 focus:border-emerald-600 focus:bg-white dark:border-[#24302b] dark:bg-[#0d1210] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus:border-emerald-500"
            />
            {fieldErrors.password?.[0] ? (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                {fieldErrors.password[0]}
              </p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#2f6f5e] px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#52a38c] dark:text-[#0d1210]"
          >
            {loading ? "Membuat akun..." : "Daftar"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-medium text-emerald-700 hover:underline dark:text-emerald-300"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
