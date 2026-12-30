import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsWorkspace } from "./_components/SettingsWorkspace";

export const metadata: Metadata = {
  title: "Pengaturan | Selaras",
  description:
    "Atur tema tampilan, modul jurnal aktif, serta ekspor dan impor data backup JSON untuk Selaras.",
};

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-28 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
      <div className="h-44 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
      <div className="h-80 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <SettingsWorkspace />
    </Suspense>
  );
}
