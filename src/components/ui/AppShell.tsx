"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ModuleKey, ThemePreference } from "@/types";
import { GlobalSearchModal } from "./GlobalSearchModal";
import { LowEnergyCheckInModal } from "./LowEnergyCheckInModal";
import { useSelarasShell } from "./ThemeProvider";
import {
  IconBrand,
  IconCharacter,
  IconClose,
  IconCoding,
  IconDashboard,
  IconHabits,
  IconMindfulness,
  IconMonitor,
  IconMoon,
  IconMore,
  IconProfessional,
  IconSelfGrowth,
  IconSettings,
  IconSun,
} from "./NavIcons";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  moduleKey?: ModuleKey;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    label: "Dashboard",
    shortLabel: "Beranda",
    icon: IconDashboard,
  },
  {
    href: "/self-growth",
    label: "Pengembangan Diri",
    shortLabel: "5-in-1",
    moduleKey: "selfGrowth",
    icon: IconSelfGrowth,
  },
  {
    href: "/habits",
    label: "Habit & Battery",
    shortLabel: "Habit",
    moduleKey: "habits",
    icon: IconHabits,
  },
  {
    href: "/coding",
    label: "Jurnal Koding",
    shortLabel: "Koding",
    moduleKey: "coding",
    icon: IconCoding,
  },
  {
    href: "/mindfulness",
    label: "Mindfulness",
    shortLabel: "Mindful",
    moduleKey: "mindfulness",
    icon: IconMindfulness,
  },
  {
    href: "/character",
    label: "Radar Karakter",
    shortLabel: "Karakter",
    moduleKey: "character",
    icon: IconCharacter,
  },
  {
    href: "/professional",
    label: "Profesional",
    shortLabel: "Karier",
    moduleKey: "professional",
    icon: IconProfessional,
  },
  {
    href: "/settings",
    label: "Pengaturan",
    shortLabel: "Atur",
    icon: IconSettings,
  },
];

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { value: "light", label: "Terang", icon: IconSun },
  { value: "dark", label: "Gelap", icon: IconMoon },
  { value: "system", label: "Sistem", icon: IconMonitor },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, resolvedTheme, setTheme, cycleTheme, enabledModules, mounted } =
    useSelarasShell();
  const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null);
  const moreOpen = moreOpenPath === pathname;
  const setMoreOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    setMoreOpenPath((curr) => {
      const isOpen = curr === pathname;
      const shouldOpen = typeof next === "function" ? next(isOpen) : next;
      return shouldOpen ? pathname : null;
    });
  };
  const [searchOpen, setSearchOpen] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);

  // Shortcut keyboard Global Search (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Tutup drawer "Lainnya" dengan Escape
  useEffect(() => {
    if (!moreOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMoreOpenPath(null);
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [moreOpen]);

  const visibleNavItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter(
        (item) => !item.moduleKey || enabledModules[item.moduleKey]
      ),
    [enabledModules]
  );

  // 4 menu utama di bottom bar HP + sisanya masuk ke drawer "Lainnya"
  const mobilePrimaryItems = visibleNavItems.slice(0, 4);
  const mobileMoreItems = visibleNavItems.slice(4);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const hasActiveInMore = mobileMoreItems.some((item) =>
    isRouteActive(item.href)
  );

  return (
    <div className="min-h-screen bg-[#f7f8f6] text-stone-900 dark:bg-[#0d1210] dark:text-stone-100">
      {/* Sidebar Desktop */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-stone-200/80 md:bg-white/95 md:backdrop-blur-md dark:md:border-emerald-950/60 dark:md:bg-[#111714]/95">
        <div className="flex h-16 items-center gap-3 border-b border-stone-200/70 px-5 dark:border-emerald-950/50">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <IconBrand className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              Selaras
            </span>
            <span className="block text-[11px] text-stone-500 dark:text-stone-400">
              Jurnal tenang terpadu
            </span>
          </div>
        </div>

        {/* Tombol Cari Cepat (Ctrl+K) & Check-In Ringkas */}
        <div className="space-y-2 px-3 pt-3">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex w-full items-center justify-between rounded-xl border border-stone-200/80 bg-stone-50/80 px-3 py-2 text-xs text-stone-500 transition-colors hover:border-emerald-300 hover:bg-white hover:text-stone-800 dark:border-emerald-950/60 dark:bg-[#161e1a] dark:text-stone-400 dark:hover:border-emerald-800 dark:hover:text-stone-200"
          >
            <span className="inline-flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <span>Cari cepat...</span>
            </span>
            <kbd className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-stone-400 ring-1 ring-stone-200 dark:bg-[#101613] dark:text-stone-500 dark:ring-emerald-950">
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => setCheckInOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600/10 px-3 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-600/15 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
          >
            <span>+ Check-In Ringkas (10 dtk)</span>
          </button>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex-1 space-y-1 overflow-y-auto px-3 py-3"
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-600/10 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                    : "text-stone-600 hover:bg-stone-100/80 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-emerald-950/40 dark:hover:text-stone-100"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 transition-colors ${
                    active
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-stone-400 group-hover:text-stone-700 dark:text-stone-500 dark:group-hover:text-stone-200"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Pengalih Tema di Footer Sidebar */}
        <div className="border-t border-stone-200/70 p-3 dark:border-emerald-950/50">
          <div className="rounded-xl bg-stone-100/90 p-1 dark:bg-[#19221e]">
            <div className="grid grid-cols-3 gap-1">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = mounted && theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setTheme(option.value)}
                    aria-pressed={selected}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "bg-white text-stone-900 shadow-xs dark:bg-emerald-950/80 dark:text-emerald-200"
                        : "text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      {/* Header Mobile */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-stone-200/80 bg-white/90 px-4 backdrop-blur-md md:hidden dark:border-emerald-950/60 dark:bg-[#111714]/90">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
            <IconBrand className="h-4 w-4" />
          </div>
          <span className="text-base font-semibold tracking-tight">Selaras</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Cari cepat"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-stone-50 text-stone-600 transition-colors hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-300"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </button>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label="Ubah mode tema terang atau gelap"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-emerald-900/60 dark:bg-[#18211d] dark:text-stone-200 dark:hover:bg-emerald-950/60"
          >
            {mounted && resolvedTheme === "dark" ? (
              <>
                <IconMoon className="h-3.5 w-3.5 text-emerald-300" />
                <span>Gelap</span>
              </>
            ) : (
              <>
                <IconSun className="h-3.5 w-3.5 text-amber-500" />
                <span>Terang</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Konten Utama */}
      <div className="md:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-5 sm:px-6 md:pb-12 md:pt-8">
          {children}
        </main>
      </div>

      {/* Bottom Bar Navigasi HP (4 menu utama + Lainnya) */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-emerald-950/60 dark:bg-[#111714]/95"
      >
        <div className="grid grid-cols-5">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = isRouteActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-emerald-700 dark:text-emerald-300"
                    : "text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="max-w-[64px] truncate">{item.shortLabel}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors ${
              moreOpen || hasActiveInMore
                ? "text-emerald-700 dark:text-emerald-300"
                : "text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
            }`}
          >
            <IconMore className="h-5 w-5" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Drawer "Lainnya" untuk HP */}
      {moreOpen ? (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu lainnya"
        >
          <button
            type="button"
            aria-label="Tutup menu lainnya"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[1px]"
          />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-stone-200 bg-white p-5 pb-8 shadow-xl dark:border-emerald-950/70 dark:bg-[#141b18]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  Modul &amp; Aksi Cepat
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Akses modul Selaras lainnya
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup"
                className="rounded-full p-2 text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-emerald-950/50"
              >
                <IconClose className="h-5 w-5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setCheckInOpen(true);
              }}
              className="mb-3 flex w-full items-center justify-center rounded-2xl bg-emerald-600/12 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
            >
              + Check-In Ringkas Low-Energy (10 dtk)
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-colors ${
                      active
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-200"
                        : "border-stone-200/80 bg-stone-50/70 text-stone-700 hover:bg-stone-100 dark:border-emerald-950/60 dark:bg-[#18211d] dark:text-stone-200"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 border-t border-stone-200/80 pt-4 dark:border-emerald-950/60">
              <p className="mb-2 text-xs font-medium text-stone-500 dark:text-stone-400">
                Tampilan Tema
              </p>
              <div className="grid grid-cols-3 gap-2">
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const selected = mounted && theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTheme(option.value)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-medium transition-colors ${
                        selected
                          ? "border-emerald-500/60 bg-emerald-600/10 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                          : "border-stone-200 text-stone-600 dark:border-emerald-950/60 dark:text-stone-300"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />
      <LowEnergyCheckInModal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
      />
    </div>
  );
}
