import type { Metadata } from "next";
import { Suspense } from "react";
import { CharacterWorkspace } from "./_components/CharacterWorkspace";

export const metadata: Metadata = {
  title: "Evaluasi & Radar Karakter | Selaras",
  description:
    "Ukur 9 nilai karakter universal, simpan snapshot evaluasi berkala, dan bandingkan perkembangannya pada Radar Chart.",
};

function CharacterSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-[440px] animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18] lg:col-span-6" />
        <div className="h-[440px] animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18] lg:col-span-6" />
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-white dark:border-emerald-950/60 dark:bg-[#141b18]" />
    </div>
  );
}

export default function CharacterPage() {
  return (
    <Suspense fallback={<CharacterSkeleton />}>
      <CharacterWorkspace />
    </Suspense>
  );
}
