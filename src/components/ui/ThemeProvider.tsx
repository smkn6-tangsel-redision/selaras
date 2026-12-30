"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_ENABLED_MODULES,
  type EnabledModules,
  type ThemePreference,
} from "@/types";

const THEME_STORAGE_KEY = "selaras_theme";
const MODULES_STORAGE_KEY = "selaras_enabled_modules";
export const SETTINGS_UPDATED_EVENT = "selaras:settings-updated";
const INTERNAL_THEME_EVENT = "selaras:internal-theme-updated";
const INTERNAL_MODULES_EVENT = "selaras:internal-modules-updated";

interface SelarasShellContextValue {
  theme: ThemePreference;
  resolvedTheme: "light" | "dark";
  setTheme: (next: ThemePreference) => void;
  cycleTheme: () => void;
  enabledModules: EnabledModules;
  setEnabledModules: (next: EnabledModules) => void;
  mounted: boolean;
}

const SelarasShellContext = createContext<SelarasShellContextValue | null>(null);

function isValidTheme(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Abaikan error storage terbatas / kuota penuh
  }
}

function parseEnabledModules(raw: string | null): EnabledModules {
  if (!raw) return DEFAULT_ENABLED_MODULES;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return DEFAULT_ENABLED_MODULES;
    }
    const obj = parsed as Partial<EnabledModules>;
    return {
      professional:
        typeof obj.professional === "boolean"
          ? obj.professional
          : DEFAULT_ENABLED_MODULES.professional,
      selfGrowth:
        typeof obj.selfGrowth === "boolean"
          ? obj.selfGrowth
          : DEFAULT_ENABLED_MODULES.selfGrowth,
      coding:
        typeof obj.coding === "boolean"
          ? obj.coding
          : DEFAULT_ENABLED_MODULES.coding,
      habits:
        typeof obj.habits === "boolean"
          ? obj.habits
          : DEFAULT_ENABLED_MODULES.habits,
      character:
        typeof obj.character === "boolean"
          ? obj.character
          : DEFAULT_ENABLED_MODULES.character,
      mindfulness:
        typeof obj.mindfulness === "boolean"
          ? obj.mindfulness
          : DEFAULT_ENABLED_MODULES.mindfulness,
    };
  } catch {
    return DEFAULT_ENABLED_MODULES;
  }
}

const emptySubscribe = () => () => {};

function subscribeTheme(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SETTINGS_UPDATED_EVENT, callback);
  window.addEventListener(INTERNAL_THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SETTINGS_UPDATED_EVENT, callback);
    window.removeEventListener(INTERNAL_THEME_EVENT, callback);
  };
}

function getThemeSnapshot(): ThemePreference {
  const saved = safeGetItem(THEME_STORAGE_KEY);
  return isValidTheme(saved) ? saved : "system";
}

function getThemeServerSnapshot(): ThemePreference {
  return "system";
}

let cachedModulesRaw: string | null = null;
let cachedModulesValue: EnabledModules = DEFAULT_ENABLED_MODULES;

function subscribeModules(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === MODULES_STORAGE_KEY || e.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SETTINGS_UPDATED_EVENT, callback);
  window.addEventListener(INTERNAL_MODULES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SETTINGS_UPDATED_EVENT, callback);
    window.removeEventListener(INTERNAL_MODULES_EVENT, callback);
  };
}

function getModulesSnapshot(): EnabledModules {
  const raw = safeGetItem(MODULES_STORAGE_KEY);
  if (raw !== cachedModulesRaw) {
    cachedModulesRaw = raw;
    cachedModulesValue = parseEnabledModules(raw);
  }
  return cachedModulesValue;
}

function getModulesServerSnapshot(): EnabledModules {
  return DEFAULT_ENABLED_MODULES;
}

function subscribeSystemDark(callback: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function getSystemDarkSnapshot(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function getSystemDarkServerSnapshot(): boolean {
  return false;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );
  const enabledModules = useSyncExternalStore(
    subscribeModules,
    getModulesSnapshot,
    getModulesServerSnapshot
  );
  const systemPrefersDark = useSyncExternalStore(
    subscribeSystemDark,
    getSystemDarkSnapshot,
    getSystemDarkServerSnapshot
  );

  const resolvedTheme: "light" | "dark" =
    theme === "system" ? (systemPrefersDark ? "dark" : "light") : theme;

  // Efek murni untuk sinkronisasi class DOM eksternal (tanpa setState)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", resolvedTheme === "dark");
  }, [resolvedTheme]);

  const setTheme = (next: ThemePreference) => {
    safeSetItem(THEME_STORAGE_KEY, next);
    window.dispatchEvent(new Event(INTERNAL_THEME_EVENT));
  };

  const cycleTheme = () => {
    const next: ThemePreference = resolvedTheme === "dark" ? "light" : "dark";
    setTheme(next);
  };

  const setEnabledModules = (next: EnabledModules) => {
    safeSetItem(MODULES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(INTERNAL_MODULES_EVENT));
  };

  return (
    <SelarasShellContext.Provider
      value={{
        theme,
        resolvedTheme,
        setTheme,
        cycleTheme,
        enabledModules,
        setEnabledModules,
        mounted,
      }}
    >
      {children}
    </SelarasShellContext.Provider>
  );
}

export function useSelarasShell(): SelarasShellContextValue {
  const ctx = useContext(SelarasShellContext);
  if (!ctx) {
    throw new Error("useSelarasShell harus dipakai di dalam <ThemeProvider>.");
  }
  return ctx;
}
