"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CHARACTER_TRAITS, HEATMAP_LABELS } from "@/types";
import { loadDashboardSummaryFromStorage } from "./dashboardMockData";
import { useSelarasShell } from "./ThemeProvider";
import { IconClose } from "./NavIcons";

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  href: string;
}

const MODULE_ITEMS: Array<SearchResultItem & { moduleKey?: keyof ReturnType<typeof useSelarasShell>["enabledModules"] }> = [
  {
    id: "nav-dashboard",
    title: "Dashboard",
    subtitle: "Ringkasan progres, 5 heatmap, radar karakter, dan tren baterai",
    category: "Halaman",
    href: "/",
  },
  {
    id: "nav-self-growth",
    title: "Pengembangan Diri (5-in-1)",
    subtitle: "Morning pages, future self, 3 fokus harian, refleksi emosi & mingguan",
    category: "Halaman",
    href: "/self-growth",
    moduleKey: "selfGrowth",
  },
  {
    id: "nav-habits",
    title: "Habit & Battery Tracker",
    subtitle: "Social Butterfly 30 hari, Atomic Habits, dan Social Battery Log",
    category: "Halaman",
    href: "/habits",
    moduleKey: "habits",
  },
  {
    id: "nav-coding",
    title: "Jurnal Koding",
    subtitle: "Roadmap proyek koding dan Bug & Solution Log",
    category: "Halaman",
    href: "/coding",
    moduleKey: "coding",
  },
  {
    id: "nav-mindfulness",
    title: "Karakter & Mindfulness",
    subtitle: "Morning intention dan checklist 9 nilai karakter",
    category: "Halaman",
    href: "/mindfulness",
    moduleKey: "mindfulness",
  },
  {
    id: "nav-character",
    title: "Evaluasi & Radar Karakter",
    subtitle: "9 slider penilaian diri & perbandingan snapshot",
    category: "Halaman",
    href: "/character",
    moduleKey: "character",
  },
  {
    id: "nav-professional",
    title: "Profesional & Portofolio",
    subtitle: "Kompas 30 hari, log harian profesional, dan tabel portofolio",
    category: "Halaman",
    href: "/professional",
    moduleKey: "professional",
  },
  {
    id: "nav-settings",
    title: "Pengaturan",
    subtitle: "Tema, toggle modul aktif, serta Export/Import JSON",
    category: "Halaman",
    href: "/settings",
  },
];

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { enabledModules } = useSelarasShell();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const allItems = useMemo<SearchResultItem[]>(() => {
    if (!open) return [];
    const { summary } = loadDashboardSummaryFromStorage();

    const pages = MODULE_ITEMS.filter(
      (item) => !item.moduleKey || enabledModules[item.moduleKey]
    );

    const projectItems: SearchResultItem[] = enabledModules.coding
      ? summary.codingProgress.activeProjects.map((p) => ({
          id: `proj-${p.id}`,
          title: p.title,
          subtitle: `${p.progress}% · ${p.techStack.join(", ")}`,
          category: "Proyek Koding",
          href: "/coding",
        }))
      : [];

    const focusItems: SearchResultItem[] = enabledModules.selfGrowth
      ? summary.todayFocusItems.map((f) => ({
          id: `focus-${f.id}`,
          title: f.text,
          subtitle: f.isDone ? "Selesai hari ini" : "Fokus 5-in-1 hari ini",
          category: "Fokus Hari Ini",
          href: "/self-growth",
        }))
      : [];

    const noteItems: SearchResultItem[] = summary.recentNotes
      .filter((n) => {
        if (n.source === "coding") return enabledModules.coding;
        if (n.source === "mindfulness") return enabledModules.mindfulness;
        if (n.source === "habits") return enabledModules.habits;
        return enabledModules.selfGrowth || enabledModules.professional;
      })
      .map((n, idx) => ({
        id: `note-${idx}-${n.date}`,
        title: n.title,
        subtitle: `${HEATMAP_LABELS[n.source]} · ${n.date}`,
        category: "Catatan Terbaru",
        href:
          n.source === "coding"
            ? "/coding"
            : n.source === "mindfulness"
              ? "/mindfulness"
              : n.source === "habits"
                ? "/habits"
                : enabledModules.selfGrowth
                  ? "/self-growth"
                  : "/professional",
      }));

    const traitItems: SearchResultItem[] = enabledModules.character
      ? CHARACTER_TRAITS.map((t) => ({
          id: `trait-${t.key}`,
          title: t.label,
          subtitle: `Nilai karakter · Skor terbaru ${summary.latestCharacterSnapshot?.scores[t.key] ?? "-"}/10`,
          category: "Nilai Karakter",
          href: "/character",
        }))
      : [];

    return [
      ...pages,
      ...projectItems,
      ...focusItems,
      ...noteItems,
      ...traitItems,
    ];
  }, [open, enabledModules]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 10);
    return allItems
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [allItems, query]);

  const safeActiveIndex =
    filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);

  const navigateTo = (href: string) => {
    onClose();
    setQuery("");
    router.push(href);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat Selaras"
    >
      <button
        type="button"
        aria-label="Tutup pencarian"
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-emerald-950/70 dark:bg-[#141b18]">
        <div className="flex items-center gap-2.5 border-b border-stone-200/80 px-4 py-3 dark:border-emerald-950/60">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4 shrink-0 text-stone-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length === 0 ? 0 : (prev + 1) % filtered.length
                );
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  filtered.length === 0
                    ? 0
                    : (prev - 1 + filtered.length) % filtered.length
                );
              } else if (e.key === "Enter" && filtered[safeActiveIndex]) {
                e.preventDefault();
                navigateTo(filtered[safeActiveIndex].href);
              }
            }}
            placeholder="Cari modul, proyek koding, fokus, atau catatan..."
            className="w-full bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-emerald-950/60 dark:hover:text-stone-200"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        <ul className="max-h-80 overflow-y-auto p-2" role="listbox">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-xs text-stone-500 dark:text-stone-400">
              Tidak ditemukan hasil untuk “{query}”.
            </li>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === safeActiveIndex;
              return (
                <li key={item.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => navigateTo(item.href)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? "bg-emerald-600/10 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-100"
                        : "text-stone-700 hover:bg-stone-100/70 dark:text-stone-200 dark:hover:bg-emerald-950/40"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.title}</p>
                      <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500 dark:bg-[#19221e] dark:text-stone-400">
                      {item.category}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        <div className="flex items-center justify-between border-t border-stone-200/70 px-4 py-2 text-[11px] text-stone-400 dark:border-emerald-950/50 dark:text-stone-500">
          <span>↑↓ pilih · Enter buka</span>
          <span>Esc tutup</span>
        </div>
      </div>
    </div>
  );
}
