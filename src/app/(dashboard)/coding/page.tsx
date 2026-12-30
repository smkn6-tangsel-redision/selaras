"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getTodayDateString } from "@/lib/dates";
import {
  PROJECT_STATUS_LABELS,
  type BugLog,
  type CodingProject,
  type CodingProjectNote,
  type ProjectStatus,
  type Tag,
} from "@/types";
import {
  CODE_LANGUAGES,
  PROJECT_LIMITS,
  PROJECT_STATUS_STYLES,
  type SyncStatus,
  codingApiRequest,
  deriveStatusFromProgress,
  formatDisplayDate,
  isSafeHttpUrl,
  isValidDateString,
  normalizeCodeLanguage,
  syncProgressFromStatus,
  syncStatusWithProgress,
} from "./data";

type ActiveTab = "projects" | "bugs";

interface ProjectFormState {
  id: string | null;
  title: string;
  description: string;
  techStackInput: string;
  status: ProjectStatus;
  progress: number;
  repoUrl: string;
  demoUrl: string;
  targetDate: string;
}

interface BugFormState {
  id: string | null;
  projectId: string;
  date: string;
  title: string;
  errorMessage: string;
  rootCause: string;
  solution: string;
  codeLanguage: string;
  codeSnippet: string;
  selectedTagIds: string[];
}

function createEmptyProjectForm(): ProjectFormState {
  return {
    id: null,
    title: "",
    description: "",
    techStackInput: "",
    status: "NOT_STARTED",
    progress: 0,
    repoUrl: "",
    demoUrl: "",
    targetDate: "",
  };
}

function createEmptyBugForm(defaultDate = ""): BugFormState {
  return {
    id: null,
    projectId: "",
    date: defaultDate,
    title: "",
    errorMessage: "",
    rootCause: "",
    solution: "",
    codeLanguage: "typescript",
    codeSnippet: "",
    selectedTagIds: [],
  };
}

export default function CodingPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("projects");
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [today, setToday] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const lastTodayRef = useRef("");
  const progressTimersRef = useRef<Record<string, number>>({});

  // State utama dari REST API (/api/coding/*)
  const [projects, setProjects] = useState<CodingProject[]>([]);
  const [bugLogs, setBugLogs] = useState<BugLog[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);

  // State form & filter Proyek
  const [projectForm, setProjectForm] = useState<ProjectFormState>(() =>
    createEmptyProjectForm()
  );
  const [projectUrlError, setProjectUrlError] = useState<string | null>(null);
  const [projectStatusFilter, setProjectStatusFilter] = useState<
    ProjectStatus | "ALL"
  >("ALL");
  const [projectSearch, setProjectSearch] = useState("");
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(
    null
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // State form & filter Bug Log
  const [bugForm, setBugForm] = useState<BugFormState>(() =>
    createEmptyBugForm("")
  );
  const [customTagInput, setCustomTagInput] = useState("");
  const [bugSearch, setBugSearch] = useState("");
  const [activeTagFilter, setActiveTagFilter] = useState<string>("ALL");

  const loadAllData = useCallback(async () => {
    setSyncStatus("loading");
    setErrorMessage(null);

    const currentToday = getTodayDateString();
    lastTodayRef.current = currentToday;
    setToday(currentToday);
    setBugForm((prev) =>
      prev.id || prev.date ? prev : { ...prev, date: currentToday }
    );

    const [projectsRes, bugsRes, tagsRes] = await Promise.all([
      codingApiRequest<CodingProject[]>("/api/coding/projects"),
      codingApiRequest<BugLog[]>("/api/coding/bugs"),
      codingApiRequest<Tag[]>("/api/coding/tags"),
    ]);

    if (
      (!projectsRes.ok && projectsRes.unauthorized) ||
      (!bugsRes.ok && bugsRes.unauthorized) ||
      (!tagsRes.ok && tagsRes.unauthorized)
    ) {
      router.replace("/login");
      return;
    }

    const errors: string[] = [];

    if (projectsRes.ok) {
      setProjects(projectsRes.data);
      setExpandedProjectId((prev) =>
        prev && projectsRes.data.some((p) => p.id === prev)
          ? prev
          : projectsRes.data[0]?.id ?? null
      );
    } else {
      errors.push(projectsRes.error);
    }

    if (bugsRes.ok) {
      setBugLogs(bugsRes.data);
    } else {
      errors.push(bugsRes.error);
    }

    if (tagsRes.ok) {
      setTags(tagsRes.data);
    } else {
      errors.push(tagsRes.error);
    }

    if (errors.length > 0) {
      setSyncStatus("error");
      setErrorMessage(errors[0]);
    } else {
      setSyncStatus("saved");
    }
  }, [router]);

  // Muat data awal dari REST API
  useEffect(() => {
    let active = true;

    async function init() {
      await Promise.resolve();
      if (!active) return;
      await loadAllData();
    }

    void init();

    return () => {
      active = false;
    };
  }, [loadAllData]);

  // Bersihkan timer debounce progres saat unmount
  useEffect(() => {
    const timers = progressTimersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  // Perbarui tanggal `today` jika tab dibiarkan terbuka melewati tengah malam WIB
  useEffect(() => {
    const syncToday = () => {
      const current = getTodayDateString();
      const prevToday = lastTodayRef.current;
      if (current === prevToday) return;
      lastTodayRef.current = current;
      setToday(current);
      setBugForm((prev) =>
        !prev.id && (!prev.date || prev.date === prevToday)
          ? { ...prev, date: current }
          : prev
      );
    };

    const interval = window.setInterval(syncToday, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") syncToday();
    };
    window.addEventListener("focus", syncToday);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", syncToday);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string) => setToast(message);

  // Ringkasan progres proyek
  const projectSummary = useMemo(() => {
    const total = projects.length;
    const completed = projects.filter((p) => p.status === "COMPLETED").length;
    const avgProgress =
      total > 0
        ? Math.round(
            projects.reduce((acc, p) => acc + p.progress, 0) / total
          )
        : 0;
    return { total, completed, avgProgress };
  }, [projects]);

  // Filter daftar proyek
  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return projects.filter((p) => {
      if (projectStatusFilter !== "ALL" && p.status !== projectStatusFilter) {
        return false;
      }
      if (!q) return true;
      return [p.title, p.description ?? "", p.techStack.join(" ")].some(
        (field) => field.toLowerCase().includes(q)
      );
    });
  }, [projects, projectStatusFilter, projectSearch]);

  // Filter daftar bug log
  const filteredBugLogs = useMemo(() => {
    const q = bugSearch.trim().toLowerCase();
    return [...bugLogs]
      .filter((log) => {
        if (
          activeTagFilter !== "ALL" &&
          !log.tags.some((t) => t.id === activeTagFilter)
        ) {
          return false;
        }
        if (!q) return true;
        return [
          log.title,
          log.errorMessage,
          log.rootCause,
          log.solution,
          log.codeSnippet ?? "",
          log.codeLanguage ?? "",
          log.tags.map((t) => t.name).join(" "),
        ].some((field) => field.toLowerCase().includes(q));
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [bugLogs, activeTagFilter, bugSearch]);

  // === Handlers: Proyek & Roadmap ===
  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setProjectUrlError(null);

    const title = projectForm.title.trim();
    if (
      title.length < PROJECT_LIMITS.titleMin ||
      title.length > PROJECT_LIMITS.titleMax
    ) {
      showToast(
        `Judul proyek harus ${PROJECT_LIMITS.titleMin}–${PROJECT_LIMITS.titleMax} karakter.`
      );
      return;
    }

    const description = projectForm.description.trim();
    if (description.length > PROJECT_LIMITS.descriptionMax) {
      showToast(
        `Deskripsi proyek maksimal ${PROJECT_LIMITS.descriptionMax} karakter.`
      );
      return;
    }

    const repo = projectForm.repoUrl.trim();
    const demo = projectForm.demoUrl.trim();
    if ((repo && !isSafeHttpUrl(repo)) || (demo && !isSafeHttpUrl(demo))) {
      setProjectUrlError("URL repo/demo harus diawali https:// atau http://");
      return;
    }

    const parsedStack = projectForm.techStackInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsedStack.length > PROJECT_LIMITS.techStackMaxItems) {
      showToast(`Maksimal ${PROJECT_LIMITS.techStackMaxItems} tech stack.`);
      return;
    }
    if (
      parsedStack.some((item) => item.length > PROJECT_LIMITS.techStackItemMax)
    ) {
      showToast(
        `Setiap item tech stack maksimal ${PROJECT_LIMITS.techStackItemMax} karakter.`
      );
      return;
    }

    const targetDate = projectForm.targetDate.trim();
    if (targetDate && !isValidDateString(targetDate)) {
      showToast("Format target tanggal tidak valid.");
      return;
    }

    const synced = syncStatusWithProgress(
      projectForm.status,
      projectForm.progress
    );

    setSyncStatus("saving");
    setErrorMessage(null);

    const payload = {
      title,
      description: description || null,
      techStack: parsedStack,
      status: synced.status,
      progress: synced.progress,
      repoUrl: repo || null,
      demoUrl: demo || null,
      targetDate: targetDate || null,
    };

    const res = projectForm.id
      ? await codingApiRequest<CodingProject>(
          `/api/coding/projects/${encodeURIComponent(projectForm.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        )
      : await codingApiRequest<CodingProject>("/api/coding/projects", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const saved = res.data;
    if (projectForm.id) {
      setProjects((prev) =>
        prev.map((p) =>
          p.id === saved.id ? { ...saved, notes: p.notes ?? [] } : p
        )
      );
      showToast(res.message ?? "Proyek diperbarui.");
    } else {
      const createdProject: CodingProject = { ...saved, notes: [] };
      setProjects((prev) => [createdProject, ...prev]);
      setExpandedProjectId(createdProject.id);
      showToast(res.message ?? "Proyek baru ditambahkan.");
    }

    setSyncStatus("saved");
    setProjectForm(createEmptyProjectForm());
  };

  const handleEditProject = (project: CodingProject) => {
    setProjectUrlError(null);
    setProjectForm({
      id: project.id,
      title: project.title,
      description: project.description ?? "",
      techStackInput: project.techStack.join(", "),
      status: project.status,
      progress: project.progress,
      repoUrl: project.repoUrl ?? "",
      demoUrl: project.demoUrl ?? "",
      targetDate: project.targetDate ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteProject = async (id: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<{ id: string }>(
      `/api/coding/projects/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const now = new Date().toISOString();
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (bugLogs.some((log) => log.projectId === id)) {
      setBugLogs((prev) =>
        prev.map((log) =>
          log.projectId === id ? { ...log, projectId: null, updatedAt: now } : log
        )
      );
    }
    if (projectForm.id === id) setProjectForm(createEmptyProjectForm());
    if (bugForm.projectId === id) {
      setBugForm((prev) => ({ ...prev, projectId: "" }));
    }
    if (expandedProjectId === id) setExpandedProjectId(null);
    setNoteDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setSyncStatus("saved");
    showToast(res.message ?? "Proyek dihapus.");
  };

  const persistProjectProgressStatus = async (
    id: string,
    status: ProjectStatus,
    progress: number
  ) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<CodingProject>(
      `/api/coding/projects/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status, progress }),
      }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === res.data.id ? { ...res.data, notes: p.notes ?? [] } : p
      )
    );
    setSyncStatus("saved");
  };

  const handleQuickProgressChange = (id: string, nextProgress: number) => {
    const safeProgress = Math.min(100, Math.max(0, Math.round(nextProgress)));
    const nextStatus = deriveStatusFromProgress(safeProgress);

    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              progress: safeProgress,
              status: nextStatus,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );

    if (progressTimersRef.current[id]) {
      window.clearTimeout(progressTimersRef.current[id]);
    }
    progressTimersRef.current[id] = window.setTimeout(() => {
      delete progressTimersRef.current[id];
      void persistProjectProgressStatus(id, nextStatus, safeProgress);
    }, 350);
  };

  const handleQuickStatusChange = (id: string, status: ProjectStatus) => {
    const current = projects.find((p) => p.id === id);
    const nextProgress = syncProgressFromStatus(status, current?.progress ?? 0);

    setProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status,
              progress: nextProgress,
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );

    if (progressTimersRef.current[id]) {
      window.clearTimeout(progressTimersRef.current[id]);
      delete progressTimersRef.current[id];
    }
    void persistProjectProgressStatus(id, status, nextProgress);
  };

  const handleAddProjectNote = async (projectId: string) => {
    const content = (noteDrafts[projectId] ?? "").trim();
    if (!content) return;

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<CodingProjectNote>(
      `/api/coding/projects/${encodeURIComponent(projectId)}/notes`,
      {
        method: "POST",
        body: JSON.stringify({
          date: today || getTodayDateString(),
          content,
        }),
      }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              notes: [res.data, ...(p.notes ?? [])],
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
    setNoteDrafts((prev) => ({ ...prev, [projectId]: "" }));
    setSyncStatus("saved");
    showToast(res.message ?? "Catatan belajar ditambahkan.");
  };

  const handleDeleteProjectNote = async (projectId: string, noteId: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<{ id: string }>(
      `/api/coding/projects/${encodeURIComponent(projectId)}/notes?noteId=${encodeURIComponent(noteId)}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              notes: (p.notes ?? []).filter((n) => n.id !== noteId),
              updatedAt: new Date().toISOString(),
            }
          : p
      )
    );
    setSyncStatus("saved");
    showToast(res.message ?? "Catatan belajar dihapus.");
  };

  // === Handlers: Bug & Solution Log + Tag Kustom ===
  const handleToggleBugTag = (tagId: string) => {
    setBugForm((prev) => {
      const exists = prev.selectedTagIds.includes(tagId);
      return {
        ...prev,
        selectedTagIds: exists
          ? prev.selectedTagIds.filter((id) => id !== tagId)
          : [...prev.selectedTagIds, tagId],
      };
    });
  };

  const handleAddCustomTag = async () => {
    const name = customTagInput.trim();
    if (!name) return;

    const existing = tags.find(
      (t) => t.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      if (!bugForm.selectedTagIds.includes(existing.id)) {
        handleToggleBugTag(existing.id);
      }
      setCustomTagInput("");
      return;
    }

    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<Tag>("/api/coding/tags", {
      method: "POST",
      body: JSON.stringify({ name, color: "emerald" }),
    });

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const newTag = res.data;
    setTags((prev) => [...prev, newTag].sort((a, b) => a.name.localeCompare(b.name)));
    setBugForm((prev) => ({
      ...prev,
      selectedTagIds: [...prev.selectedTagIds, newTag.id],
    }));
    setCustomTagInput("");
    setSyncStatus("saved");
    showToast(`Tag "${newTag.name}" ditambahkan.`);
  };

  const handleSaveBugLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      bugForm.title.trim().length < 2 ||
      !bugForm.errorMessage.trim() ||
      !bugForm.solution.trim()
    ) {
      showToast("Judul (min. 2 karakter), pesan error, dan solusi wajib diisi.");
      return;
    }

    const logDate = bugForm.date || today || getTodayDateString();
    if (!isValidDateString(logDate)) {
      showToast("Format tanggal bug log tidak valid.");
      return;
    }

    // Endpoint /api/coding/bugs menerima array nama tag (string[])
    const selectedTagNames = tags
      .filter((t) => bugForm.selectedTagIds.includes(t.id))
      .map((t) => t.name);

    setSyncStatus("saving");
    setErrorMessage(null);

    const payload = {
      projectId: bugForm.projectId || null,
      date: logDate,
      title: bugForm.title.trim(),
      errorMessage: bugForm.errorMessage.trim(),
      rootCause: bugForm.rootCause.trim(),
      solution: bugForm.solution.trim(),
      codeLanguage: normalizeCodeLanguage(bugForm.codeLanguage),
      codeSnippet: bugForm.codeSnippet.trim() || null,
      tags: selectedTagNames,
    };

    const res = bugForm.id
      ? await codingApiRequest<BugLog>(
          `/api/coding/bugs/${encodeURIComponent(bugForm.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        )
      : await codingApiRequest<BugLog>("/api/coding/bugs", {
          method: "POST",
          body: JSON.stringify(payload),
        });

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    const saved = res.data;
    setBugLogs((prev) =>
      bugForm.id
        ? prev.map((log) => (log.id === saved.id ? saved : log))
        : [saved, ...prev]
    );
    // Sinkronkan jika ada tag baru yang dibuat oleh server
    if (saved.tags.length > 0) {
      setTags((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const added = saved.tags.filter((t) => !existingIds.has(t.id));
        return added.length > 0
          ? [...prev, ...added].sort((a, b) => a.name.localeCompare(b.name))
          : prev;
      });
    }

    setSyncStatus("saved");
    showToast(
      res.message ??
        (bugForm.id ? "Catatan bug diperbarui." : "Bug & solusi berhasil dicatat.")
    );
    setBugForm(createEmptyBugForm(today || getTodayDateString()));
  };

  const handleEditBugLog = (log: BugLog) => {
    setBugForm({
      id: log.id,
      projectId: log.projectId ?? "",
      date: log.date,
      title: log.title,
      errorMessage: log.errorMessage,
      rootCause: log.rootCause,
      solution: log.solution,
      codeLanguage: normalizeCodeLanguage(log.codeLanguage),
      codeSnippet: log.codeSnippet ?? "",
      selectedTagIds: log.tags.map((t) => t.id),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteBugLog = async (id: string) => {
    setSyncStatus("saving");
    setErrorMessage(null);

    const res = await codingApiRequest<{ id: string }>(
      `/api/coding/bugs/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    );

    if (!res.ok) {
      if (res.unauthorized) {
        router.replace("/login");
        return;
      }
      setSyncStatus("error");
      setErrorMessage(res.error);
      showToast(res.error);
      return;
    }

    setBugLogs((prev) => prev.filter((log) => log.id !== id));
    if (bugForm.id === id) {
      setBugForm(createEmptyBugForm(today || getTodayDateString()));
    }
    setSyncStatus("saved");
    showToast(res.message ?? "Catatan bug dihapus.");
  };

  const handleCopySnippet = async (snippet: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(snippet);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = snippet;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        try {
          textarea.select();
          const ok = document.execCommand("copy");
          if (!ok) {
            throw new Error("execCommand copy returned false");
          }
        } finally {
          document.body.removeChild(textarea);
        }
      }
      showToast("Cuplikan kode disalin.");
    } catch {
      showToast("Gagal menyalin cuplikan kode.");
    }
  };

  const getProjectTitle = (projectId: string | null) =>
    projects.find((p) => p.id === projectId)?.title ?? null;

  return (
    <div className="min-h-screen bg-stone-50 text-stone-800 dark:bg-stone-950 dark:text-stone-100">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Toast Notifikasi */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 right-5 z-50 rounded-xl border border-stone-200 bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 shadow-lg dark:border-stone-700 dark:bg-stone-100 dark:text-stone-900 md:bottom-5"
          >
            {toast}
          </div>
        )}

        {/* Header Modul */}
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-stone-500 dark:text-stone-400">
              Selaras · Ruang Eksplorasi Teknis
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 sm:text-3xl">
              Jurnal Koding
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Pantau progres proyek tanpa tergesa dan dokumentasikan setiap bug
              beserta solusinya agar mudah dicari kembali.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full border px-3 py-1.5 font-medium ${
                syncStatus === "saving" || syncStatus === "loading"
                  ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300"
                  : syncStatus === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
              }`}
            >
              {syncStatus === "loading"
                ? "Memuat..."
                : syncStatus === "saving"
                  ? "Saving..."
                  : syncStatus === "error"
                    ? "Error"
                    : "Saved"}
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              {projectSummary.total} Proyek ({projectSummary.completed} Selesai)
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              Rata-rata {projectSummary.avgProgress}%
            </span>
            <span className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
              {bugLogs.length} Bug Log
            </span>
          </div>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => void loadAllData()}
              className="rounded-lg border border-rose-300 bg-white px-3 py-1 font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-stone-900 dark:text-rose-300 dark:hover:bg-rose-950"
            >
              Coba Lagi
            </button>
          </div>
        )}

        {/* Tab Navigasi */}
        <nav
          aria-label="Bagian Jurnal Koding"
          className="mb-6 flex gap-1.5 rounded-2xl border border-stone-200/80 bg-white p-1.5 dark:border-stone-800 dark:bg-stone-900/70"
        >
          {(
            [
              { id: "projects", label: "Progres & Roadmap Proyek" },
              { id: "bugs", label: "Bug & Solution Log" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-stone-900 text-stone-50 shadow-sm dark:bg-stone-100 dark:text-stone-900"
                    : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* ================================================================= */}
        {/* TAB 1: PROGRES & ROADMAP PROYEK                                   */}
        {/* ================================================================= */}
        {activeTab === "projects" && (
          <section className="space-y-6">
            {/* Form Tambah / Edit Proyek */}
            <form
              onSubmit={handleSaveProject}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4 dark:border-stone-800">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {projectForm.id ? "Edit Proyek" : "Tambah Proyek Koding"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Atur tech stack, status, dan target progres proyek belajarmu.
                  </p>
                </div>
                {projectForm.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setProjectUrlError(null);
                      setProjectForm(createEmptyProjectForm());
                    }}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="proj-title"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Nama Proyek *
                  </label>
                  <input
                    id="proj-title"
                    type="text"
                    required
                    maxLength={PROJECT_LIMITS.titleMax}
                    value={projectForm.title}
                    onChange={(e) =>
                      setProjectForm((prev) => ({
                        ...prev,
                        title: e.target.value,
                      }))
                    }
                    placeholder="Contoh: Selaras — Modul Jurnal Koding"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="proj-stack"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Tech Stack (pisahkan dengan koma)
                  </label>
                  <input
                    id="proj-stack"
                    type="text"
                    value={projectForm.techStackInput}
                    onChange={(e) =>
                      setProjectForm((prev) => ({
                        ...prev,
                        techStackInput: e.target.value,
                      }))
                    }
                    placeholder="Next.js, TypeScript, Tailwind CSS, Prisma"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="proj-status"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Status Proyek
                  </label>
                  <select
                    id="proj-status"
                    value={projectForm.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as ProjectStatus;
                      setProjectForm((prev) => ({
                        ...prev,
                        status: nextStatus,
                        progress: syncProgressFromStatus(
                          nextStatus,
                          prev.progress
                        ),
                      }));
                    }}
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  >
                    {(
                      Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]
                    ).map((status) => (
                      <option key={status} value={status}>
                        {PROJECT_STATUS_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-stone-700 dark:text-stone-300">
                    <label htmlFor="proj-progress">Progres</label>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {projectForm.progress}%
                    </span>
                  </div>
                  <input
                    id="proj-progress"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={projectForm.progress}
                    onChange={(e) => {
                      const nextProgress = Number(e.target.value);
                      setProjectForm((prev) => ({
                        ...prev,
                        progress: nextProgress,
                        status: deriveStatusFromProgress(nextProgress),
                      }));
                    }}
                    className="mt-3 w-full accent-emerald-600 dark:accent-emerald-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="proj-desc"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Deskripsi / Fokus Roadmap
                  </label>
                  <textarea
                    id="proj-desc"
                    rows={2}
                    maxLength={PROJECT_LIMITS.descriptionMax}
                    value={projectForm.description}
                    onChange={(e) =>
                      setProjectForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    placeholder="Apa tujuan utama proyek ini dan milestone terdekatnya?"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="proj-repo"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    URL Repository (opsional)
                  </label>
                  <input
                    id="proj-repo"
                    type="url"
                    value={projectForm.repoUrl}
                    onChange={(e) => {
                      setProjectUrlError(null);
                      setProjectForm((prev) => ({
                        ...prev,
                        repoUrl: e.target.value,
                      }));
                    }}
                    placeholder="https://github.com/username/repo"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proj-demo"
                      className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                    >
                      URL Demo (opsional)
                    </label>
                    <input
                      id="proj-demo"
                      type="url"
                      value={projectForm.demoUrl}
                      onChange={(e) => {
                        setProjectUrlError(null);
                        setProjectForm((prev) => ({
                          ...prev,
                          demoUrl: e.target.value,
                        }));
                      }}
                      placeholder="https://app.vercel.app"
                      className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="proj-target"
                      className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                    >
                      Target Selesai
                    </label>
                    <input
                      id="proj-target"
                      type="date"
                      value={projectForm.targetDate}
                      onChange={(e) =>
                        setProjectForm((prev) => ({
                          ...prev,
                          targetDate: e.target.value,
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                    />
                  </div>
                </div>
              </div>

              {projectUrlError && (
                <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
                  {projectUrlError}
                </p>
              )}

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {projectForm.id ? "Simpan Perubahan" : "Tambah Proyek"}
                </button>
              </div>
            </form>

            {/* Filter & Pencarian Proyek */}
            <div className="flex flex-col gap-3 rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/70 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="search"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Cari nama proyek atau tech stack..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100 sm:max-w-xs"
              />

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { value: "ALL", label: "Semua" },
                    { value: "NOT_STARTED", label: "Belum Mulai" },
                    { value: "IN_PROGRESS", label: "Sedang Berjalan" },
                    { value: "COMPLETED", label: "Selesai" },
                  ] as const
                ).map((item) => {
                  const active = projectStatusFilter === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setProjectStatusFilter(item.value)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daftar Kartu Proyek */}
            <div className="space-y-4">
              {filteredProjects.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                  Belum ada proyek yang sesuai dengan filter saat ini.
                </div>
              ) : (
                filteredProjects.map((project) => {
                  const isExpanded = expandedProjectId === project.id;
                  const notes = project.notes ?? [];
                  return (
                    <article
                      key={project.id}
                      className="rounded-2xl border border-stone-200/80 bg-white p-5 transition hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-stone-700"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                              {project.title}
                            </h3>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${PROJECT_STATUS_STYLES[project.status]}`}
                            >
                              {PROJECT_STATUS_LABELS[project.status]}
                            </span>
                          </div>
                          {project.description && (
                            <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                              {project.description}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <select
                            aria-label={`Ubah status ${project.title}`}
                            value={project.status}
                            onChange={(e) =>
                              handleQuickStatusChange(
                                project.id,
                                e.target.value as ProjectStatus
                              )
                            }
                            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-700 outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300"
                          >
                            {(
                              Object.keys(
                                PROJECT_STATUS_LABELS
                              ) as ProjectStatus[]
                            ).map((status) => (
                              <option key={status} value={status}>
                                {PROJECT_STATUS_LABELS[status]}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleEditProject(project)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(project.id)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>

                      {/* Tech Stack & Tautan */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          {project.techStack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-700 dark:bg-stone-800 dark:text-stone-300"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
                          {project.targetDate && (
                            <span>
                              Target: {formatDisplayDate(project.targetDate)}
                            </span>
                          )}
                          {project.repoUrl && isSafeHttpUrl(project.repoUrl) && (
                            <a
                              href={project.repoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-2 dark:text-emerald-400"
                            >
                              Repo ↗
                            </a>
                          )}
                          {project.demoUrl && isSafeHttpUrl(project.demoUrl) && (
                            <a
                              href={project.demoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-emerald-700 underline decoration-emerald-700/30 underline-offset-2 dark:text-emerald-400"
                            >
                              Demo ↗
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Slider Progres Interaktif */}
                      <div className="mt-4 rounded-xl bg-stone-50 p-3.5 dark:bg-stone-950/50">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-stone-600 dark:text-stone-400">
                            Progres Pengerjaan (geser untuk update)
                          </span>
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {project.progress}%
                          </span>
                        </div>
                        <input
                          type="range"
                          aria-label={`Progres ${project.title}`}
                          min={0}
                          max={100}
                          step={5}
                          value={project.progress}
                          onChange={(e) =>
                            handleQuickProgressChange(
                              project.id,
                              Number(e.target.value)
                            )
                          }
                          className="mt-2 w-full accent-emerald-600 dark:accent-emerald-500"
                        />
                      </div>

                      {/* Catatan Belajar Proyek */}
                      <div className="mt-4 border-t border-stone-100 pt-3 dark:border-stone-800">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProjectId(isExpanded ? null : project.id)
                          }
                          className="flex w-full items-center justify-between text-left text-xs font-medium text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                        >
                          <span>Catatan Belajar ({notes.length})</span>
                          <span>{isExpanded ? "Tutup ▲" : "Buka ▼"}</span>
                        </button>

                        {isExpanded && (
                          <div className="mt-3 space-y-3">
                            <div className="flex flex-col gap-2 sm:flex-row">
                              <input
                                type="text"
                                value={noteDrafts[project.id] ?? ""}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({
                                    ...prev,
                                    [project.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddProjectNote(project.id);
                                  }
                                }}
                                placeholder="Tulis catatan belajar hari ini untuk proyek ini..."
                                className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddProjectNote(project.id)}
                                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                              >
                                Tambah Catatan
                              </button>
                            </div>

                            {notes.length === 0 ? (
                              <p className="text-xs text-stone-500 dark:text-stone-400">
                                Belum ada catatan belajar untuk proyek ini.
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {notes.map((note) => (
                                  <li
                                    key={note.id}
                                    className="flex items-start justify-between gap-3 rounded-xl border border-stone-100 bg-stone-50/70 px-3.5 py-2.5 text-sm dark:border-stone-800 dark:bg-stone-950/40"
                                  >
                                    <div>
                                      <p className="text-xs text-stone-500 dark:text-stone-400">
                                        {formatDisplayDate(note.date)}
                                      </p>
                                      <p className="mt-0.5 text-stone-800 dark:text-stone-200">
                                        {note.content}
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteProjectNote(
                                          project.id,
                                          note.id
                                        )
                                      }
                                      className="shrink-0 text-xs text-stone-400 hover:text-rose-600 dark:hover:text-rose-400"
                                    >
                                      Hapus
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* ================================================================= */}
        {/* TAB 2: BUG & SOLUTION LOG                                         */}
        {/* ================================================================= */}
        {activeTab === "bugs" && (
          <section className="space-y-6">
            {/* Form Catat Bug & Solusi */}
            <form
              onSubmit={handleSaveBugLog}
              className="rounded-2xl border border-stone-200/80 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900/70 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4 dark:border-stone-800">
                <div>
                  <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
                    {bugForm.id
                      ? "Edit Bug & Solution Log"
                      : "Catat Bug & Solusi"}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Simpan pesan error, akar masalah, dan cuplikan kode aman
                    (selalu di-render sebagai teks literal, bebas XSS).
                  </p>
                </div>
                {bugForm.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setBugForm(
                        createEmptyBugForm(today || getTodayDateString())
                      )
                    }
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                  >
                    Batal Edit
                  </button>
                )}
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-3">
                <div className="md:col-span-2">
                  <label
                    htmlFor="bug-title"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Judul Singkat Bug *
                  </label>
                  <input
                    id="bug-title"
                    type="text"
                    required
                    value={bugForm.title}
                    onChange={(e) =>
                      setBugForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="Contoh: Hydration mismatch saat membaca tanggal lokal"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bug-date"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Tanggal
                  </label>
                  <input
                    id="bug-date"
                    type="date"
                    required
                    value={bugForm.date}
                    onChange={(e) =>
                      setBugForm((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bug-project"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Terkait Proyek (opsional)
                  </label>
                  <select
                    id="bug-project"
                    value={bugForm.projectId}
                    onChange={(e) =>
                      setBugForm((prev) => ({
                        ...prev,
                        projectId: e.target.value,
                      }))
                    }
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-400 dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  >
                    <option value="">— Umum / Tidak terikat proyek —</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="bug-error"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Pesan Error *
                  </label>
                  <input
                    id="bug-error"
                    type="text"
                    required
                    value={bugForm.errorMessage}
                    onChange={(e) =>
                      setBugForm((prev) => ({
                        ...prev,
                        errorMessage: e.target.value,
                      }))
                    }
                    placeholder="Tempel pesan error dari terminal atau browser console..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2 font-mono text-xs text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="bug-cause"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Penyebab Utama (Root Cause)
                  </label>
                  <textarea
                    id="bug-cause"
                    rows={3}
                    value={bugForm.rootCause}
                    onChange={(e) =>
                      setBugForm((prev) => ({
                        ...prev,
                        rootCause: e.target.value,
                      }))
                    }
                    placeholder="Mengapa bug ini terjadi?"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bug-solution"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Solusi *
                  </label>
                  <textarea
                    id="bug-solution"
                    rows={3}
                    required
                    value={bugForm.solution}
                    onChange={(e) =>
                      setBugForm((prev) => ({
                        ...prev,
                        solution: e.target.value,
                      }))
                    }
                    placeholder="Langkah perbaikan yang berhasil menyelesaikan masalah..."
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-sm text-stone-900 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950/60 dark:text-stone-100"
                  />
                </div>
              </div>

              {/* Cuplikan Kode */}
              <div className="mt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="bug-snippet"
                    className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                  >
                    Cuplikan Kode Solusi (opsional · aman dari XSS)
                  </label>
                  <select
                    aria-label="Bahasa cuplikan kode"
                    value={bugForm.codeLanguage}
                    onChange={(e) =>
                      setBugForm((prev) => ({
                        ...prev,
                        codeLanguage: e.target.value,
                      }))
                    }
                    className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-700 outline-none dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300"
                  >
                    {CODE_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  id="bug-snippet"
                  rows={4}
                  value={bugForm.codeSnippet}
                  onChange={(e) =>
                    setBugForm((prev) => ({
                      ...prev,
                      codeSnippet: e.target.value,
                    }))
                  }
                  placeholder="// Tempel potongan kode perbaikan di sini..."
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-900 p-3 font-mono text-xs leading-relaxed text-stone-100 outline-none focus:border-stone-500 dark:border-stone-700 dark:bg-stone-950"
                />
              </div>

              {/* Pilihan Tag + Tambah Tag Kustom */}
              <div className="mt-4">
                <span className="block text-xs font-medium text-stone-700 dark:text-stone-300">
                  Tag Bahasa / Framework &amp; Tag Kustom
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const selected = bugForm.selectedTagIds.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleToggleBugTag(tag.id)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected
                            ? "border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-stone-950"
                            : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-950 dark:text-stone-300 dark:hover:bg-stone-800"
                        }`}
                      >
                        #{tag.name}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 flex max-w-sm gap-2">
                  <input
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddCustomTag();
                      }
                    }}
                    placeholder="Tambah tag kustom (mis. Auth, Docker)..."
                    className="flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomTag}
                    className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    + Tag
                  </button>
                </div>
              </div>

              <div className="mt-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
                >
                  {bugForm.id ? "Simpan Perubahan" : "Simpan Bug Log"}
                </button>
              </div>
            </form>

            {/* Filter Tag & Pencarian Bug Log */}
            <div className="space-y-3 rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-stone-800 dark:bg-stone-900/70">
              <input
                type="search"
                value={bugSearch}
                onChange={(e) => setBugSearch(e.target.value)}
                placeholder="Cari judul bug, pesan error, solusi, atau cuplikan kode..."
                className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-sm text-stone-800 outline-none focus:border-stone-400 focus:bg-white dark:border-stone-700 dark:bg-stone-950 dark:text-stone-100"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTagFilter("ALL")}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    activeTagFilter === "ALL"
                      ? "bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
                  }`}
                >
                  Semua Tag
                </button>
                {tags.map((tag) => {
                  const active = activeTagFilter === tag.id;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setActiveTagFilter(tag.id)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                        active
                          ? "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"
                      }`}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daftar Bug & Solution Log */}
            <div className="space-y-4">
              {filteredBugLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-400">
                  Belum ada catatan bug yang cocok dengan pencarian atau tag.
                </div>
              ) : (
                filteredBugLogs.map((log) => {
                  const projectTitle = getProjectTitle(log.projectId);
                  return (
                    <article
                      key={log.id}
                      className="rounded-2xl border border-stone-200/80 bg-white p-5 transition hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/70 dark:hover:border-stone-700"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-100 pb-3 dark:border-stone-800">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                            <time>{formatDisplayDate(log.date)}</time>
                            {projectTitle && (
                              <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-600 dark:bg-stone-800 dark:text-stone-300">
                                {projectTitle}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-stone-900 dark:text-stone-100">
                            {log.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditBugLog(log)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBugLog(log.id)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            Hapus
                          </button>
                        </div>
                      </div>

                      {/* Pesan Error */}
                      <div className="mt-3 rounded-xl border border-rose-200/70 bg-rose-50/70 px-3.5 py-2.5 dark:border-rose-900/60 dark:bg-rose-950/30">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                          Error
                        </p>
                        <p className="mt-1 break-words font-mono text-xs text-rose-900 dark:text-rose-200">
                          {log.errorMessage}
                        </p>
                      </div>

                      {/* Penyebab & Solusi */}
                      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
                        <div>
                          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                            Penyebab
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                            {log.rootCause || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Solusi
                          </p>
                          <p className="mt-1 leading-relaxed text-stone-800 dark:text-stone-200">
                            {log.solution}
                          </p>
                        </div>
                      </div>

                      {/* Cuplikan Kode — selalu dirender sebagai React text node (aman dari XSS) */}
                      {log.codeSnippet && (
                        <div className="mt-4 overflow-hidden rounded-xl border border-stone-800 bg-stone-900 dark:bg-stone-950">
                          <div className="flex items-center justify-between border-b border-stone-800 px-3.5 py-2 text-xs text-stone-400">
                            <span className="font-mono">
                              {log.codeLanguage ?? "code"}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopySnippet(log.codeSnippet!)
                              }
                              className="rounded-md px-2 py-0.5 text-xs text-stone-300 transition hover:bg-stone-800 hover:text-white"
                            >
                              Salin Kode
                            </button>
                          </div>
                          <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-stone-100">
                            <code>{log.codeSnippet}</code>
                          </pre>
                        </div>
                      )}

                      {/* Daftar Tag */}
                      {log.tags.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {log.tags.map((tag) => (
                            <span
                              key={tag.id}
                              className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-300"
                            >
                              #{tag.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
