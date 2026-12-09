"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";

type Task = {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  createdAt: number;
};

type Filter = "today" | "all" | "completed";

function isTaskList(value: unknown): value is Task[] {
  return (
    Array.isArray(value) &&
    value.every(
      (task) =>
        typeof task.id === "string" &&
        typeof task.title === "string" &&
        typeof task.dueDate === "string" &&
        typeof task.completed === "boolean" &&
        typeof task.createdAt === "number",
    )
  );
}

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: "sun" | "inbox" | "check" | "search" | "plus" | "trash" | "sparkles" | "calendar" | "arrow";
  className?: string;
}) {
  const paths = {
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </>
    ),
    inbox: (
      <>
        <path d="M4 4h16l2 11v4a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-4L4 4Z" />
        <path d="M2 15h5l2 3h6l2-3h5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    plus: <path d="M12 5v14m-7-7h14" />,
    trash: (
      <>
        <path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
        <path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 11h18" />
      </>
    ),
    arrow: <path d="M7 17 17 7M7 7h10v10" />,
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
    >
      {paths[name]}
    </svg>
  );
}

function formatDate(date: Date, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("id-ID", options).format(date);
}

function getLocalDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<Filter>("today");
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [today, setToday] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setToday(getLocalDateString(new Date()));
      try {
        const response = await fetch("/api/tasks", { cache: "no-store" });
        const data: unknown = await response.json();
        if (
          !response.ok ||
          !data ||
          typeof data !== "object" ||
          !("success" in data) ||
          data.success !== true ||
          !("tasks" in data) ||
          !isTaskList(data.tasks)
        ) {
          const message =
            data && typeof data === "object" && "error" in data
              ? String(data.error)
              : "Tidak dapat membaca daftar tugas dari spreadsheet.";
          throw new Error(message);
        }

        let loadedTasks = data.tasks;
        if (loadedTasks.length === 0) {
          const oldTasksText = window.localStorage.getItem("ritme-tasks");
          if (oldTasksText) {
            const oldTasks: unknown = JSON.parse(oldTasksText);
            if (!isTaskList(oldTasks)) {
              throw new Error("Data tugas lokal lama memiliki format yang tidak valid.");
            }
            if (oldTasks.length > 0) {
              const importResponse = await fetch("/api/tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "import", tasks: oldTasks }),
              });
              const importResult: unknown = await importResponse.json();
              if (
                !importResponse.ok ||
                !importResult ||
                typeof importResult !== "object" ||
                !("success" in importResult) ||
                importResult.success !== true
              ) {
                const message =
                  importResult && typeof importResult === "object" && "error" in importResult
                    ? String(importResult.error)
                    : "Gagal memindahkan tugas lama ke spreadsheet.";
                throw new Error(message);
              }
              loadedTasks = oldTasks;
              window.localStorage.removeItem("ritme-tasks");
            }
          }
        } else {
          window.localStorage.removeItem("ritme-tasks");
        }
        if (!cancelled) setTasks(loadedTasks);
      } catch (error) {
        console.error("Tidak dapat memuat daftar tugas dari spreadsheet:", error);
        if (!cancelled) {
          setSyncError(error instanceof Error ? error.message : "Tidak dapat memuat spreadsheet.");
        }
      } finally {
        if (!cancelled) setIsLoaded(true);
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  async function sendAction(payload: unknown) {
    setIsSaving(true);
    setSyncError("");
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (
        !response.ok ||
        !result ||
        typeof result !== "object" ||
        !("success" in result) ||
        result.success !== true
      ) {
        const message =
          result && typeof result === "object" && "error" in result
            ? String(result.error)
            : "Perubahan tidak berhasil disimpan ke spreadsheet.";
        throw new Error(message);
      }
      return true;
    } catch (error) {
      console.error("Tidak dapat menyimpan perubahan ke spreadsheet:", error);
      setSyncError(error instanceof Error ? error.message : "Gagal menyimpan ke spreadsheet.");
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  const completedCount = tasks.filter((task) => task.completed).length;
  const activeCount = tasks.length - completedCount;
  const todayCount = tasks.filter(
    (task) => !task.completed && (!task.dueDate || task.dueDate <= today),
  ).length;

  const visibleTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (filter === "completed") return task.completed;
        if (task.completed) return false;
        if (filter === "today") return !task.dueDate || task.dueDate <= today;
        return true;
      })
      .filter((task) => task.title.toLowerCase().includes(query.trim().toLowerCase()))
      .sort((a, b) => {
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate) return -1;
        if (b.dueDate) return 1;
        return a.createdAt - b.createdAt;
      });
  }, [filter, query, tasks, today]);

  async function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !isLoaded || isSaving) return;
    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmedTitle,
      dueDate,
      completed: false,
      createdAt: Date.now(),
    };
    if (await sendAction({ action: "upsert", task })) {
      setTasks((current) => [...current, task]);
      setTitle("");
      setDueDate("");
    }
  }

  async function toggleTask(id: string) {
    if (isSaving) return;
    const task = tasks.find((item) => item.id === id);
    if (!task) return;
    const updatedTask = { ...task, completed: !task.completed };
    if (await sendAction({ action: "upsert", task: updatedTask })) {
      setTasks((current) =>
        current.map((item) => (item.id === id ? updatedTask : item)),
      );
    }
  }

  async function deleteTask(id: string) {
    if (isSaving) return;
    if (await sendAction({ action: "delete", id })) {
      setTasks((current) => current.filter((task) => task.id !== id));
    }
  }

  async function clearCompleted() {
    if (isSaving) return;
    if (await sendAction({ action: "clearCompleted" })) {
      setTasks((current) => current.filter((task) => !task.completed));
    }
  }

  const dateLabel = today
    ? formatDate(new Date(`${today}T00:00:00`), {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  const filterTitle = {
    today: "Hari ini",
    all: "Semua tugas",
    completed: "Selesai",
  }[filter];

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Ritme, beranda">
          <span className="brand-mark">
            <Icon name="check" className="h-5 w-5" />
          </span>
          <span>ritme<span className="brand-period">.</span></span>
        </a>

        <div className="sidebar-label">MENU</div>
        <nav className="nav-list" aria-label="Filter tugas">
          <button
            className={`nav-item ${filter === "today" ? "nav-item-active" : ""}`}
            onClick={() => setFilter("today")}
          >
            <Icon name="sun" />
            <span>Hari ini</span>
            <span className="nav-count">{todayCount}</span>
          </button>
          <button
            className={`nav-item ${filter === "all" ? "nav-item-active" : ""}`}
            onClick={() => setFilter("all")}
          >
            <Icon name="inbox" />
            <span>Semua tugas</span>
            <span className="nav-count">{activeCount}</span>
          </button>
          <button
            className={`nav-item ${filter === "completed" ? "nav-item-active" : ""}`}
            onClick={() => setFilter("completed")}
          >
            <Icon name="check" />
            <span>Selesai</span>
            <span className="nav-count">{completedCount}</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="focus-card">
            <span className="focus-icon"><Icon name="sparkles" className="h-4 w-4" /></span>
            <p className="focus-title">Satu langkah kecil</p>
            <p className="focus-copy">lebih dekat ke tujuanmu.</p>
            <div className="focus-progress">
              <span style={{ width: `${tasks.length ? (completedCount / tasks.length) * 100 : 0}%` }} />
            </div>
            <p className="focus-caption">{completedCount} dari {tasks.length} tugas selesai</p>
          </div>
          <div className="sidebar-footer">
            <span className="avatar">D</span>
            <span className="profile-name">Ruang pribadiku</span>
            <span className="online-dot" />
          </div>
        </div>
      </aside>

      <section className="workspace">
        <header className="topbar">
          <div className="breadcrumb">Ruang kerja <span>/</span> <strong>{filterTitle}</strong></div>
          <label className="search-box">
            <Icon name="search" className="h-[18px] w-[18px]" />
            <input
              aria-label="Cari tugas"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari tugas..."
              value={query}
            />
            <kbd>⌘ K</kbd>
          </label>
        </header>

        <div className="content">
          <div className="page-intro">
            <p className="date-label"><span className="date-dot" />{dateLabel}</p>
            <div className="intro-row">
              <div>
                <h1>{filter === "today" ? <>Jalani dengan<br className="mobile-break" /> <span>lebih ringan.</span></> : filterTitle}</h1>
                <p className="page-subtitle">
                  {filter === "today"
                    ? "Sedikit demi sedikit, semua akan selesai."
                    : filter === "completed"
                      ? "Lihat semua hal yang sudah kamu tuntaskan."
                      : "Semua yang ingin kamu selesaikan, ada di sini."}
                </p>
              </div>
              <div className="completion-pill">
                <span className="completion-check"><Icon name="check" className="h-3.5 w-3.5" /></span>
                <span><strong>{completedCount}</strong> selesai</span>
              </div>
            </div>
          </div>

          {syncError && (
            <div className="storage-message" role="status">
              {syncError}
              <button onClick={() => setSyncError("")} aria-label="Tutup pesan">×</button>
            </div>
          )}

          {filter !== "completed" && (
            <form className="add-task-card" onSubmit={addTask}>
              <span className="add-icon"><Icon name="plus" className="h-5 w-5" /></span>
              <input
                aria-label="Tulis tugas baru"
                autoComplete="off"
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Apa yang ingin kamu selesaikan?"
                value={title}
              />
              <label className="date-input">
                <Icon name="calendar" className="h-4 w-4" />
                <input
                  aria-label="Tanggal tugas"
                  onChange={(event) => setDueDate(event.target.value)}
                  type="date"
                  value={dueDate}
                />
              </label>
              <button className="add-button" disabled={!title.trim() || !isLoaded || isSaving} type="submit">
                {isSaving ? "Menyimpan..." : "Tambahkan"} <span className="button-plus">+</span>
              </button>
            </form>
          )}

          <div className="list-heading">
            <div>
              <h2>{filter === "today" ? "Daftar tugas" : filterTitle}</h2>
              <span className="task-count">{visibleTasks.length} tugas</span>
            </div>
            {filter === "completed" && completedCount > 0 && (
              <button className="clear-button" disabled={isSaving} onClick={clearCompleted}>
                <Icon name="trash" className="h-4 w-4" /> Hapus semua
              </button>
            )}
          </div>

          <div className="task-list">
            {!isLoaded ? (
              <div className="empty-state"><p>Memuat tugas dari spreadsheet...</p></div>
            ) : visibleTasks.length > 0 ? (
              visibleTasks.map((task) => (
                <article className={`task-row ${task.completed ? "task-completed" : ""}`} key={task.id}>
                  <button
                    aria-label={task.completed ? `Tandai ${task.title} belum selesai` : `Tandai ${task.title} selesai`}
                    aria-pressed={task.completed}
                    className="task-checkbox"
                    disabled={isSaving}
                    onClick={() => toggleTask(task.id)}
                  >
                    {task.completed && <Icon name="check" className="h-3.5 w-3.5" />}
                  </button>
                  <div className="task-main">
                    <p className="task-title">{task.title}</p>
                    <p className="task-meta">
                      {task.dueDate ? (
                        <>
                          <Icon name="calendar" className="h-3.5 w-3.5" />
                          {task.dueDate === today
                            ? "Hari ini"
                            : formatDate(new Date(`${task.dueDate}T00:00:00`), { day: "numeric", month: "short" })}
                        </>
                      ) : (
                        <><span className="task-meta-dot" />Tanpa tenggat</>
                      )}
                    </p>
                  </div>
                  <button
                    aria-label={`Hapus ${task.title}`}
                    className="delete-button"
                    disabled={isSaving}
                    onClick={() => deleteTask(task.id)}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <span className="empty-icon">
                  <Icon name={filter === "completed" ? "check" : "sparkles"} className="h-6 w-6" />
                </span>
                <h3>
                  {query
                    ? "Tugas tidak ditemukan"
                    : filter === "completed"
                      ? "Belum ada yang selesai"
                      : filter === "today"
                        ? "Hari ini masih kosong"
                        : "Belum ada tugas"}
                </h3>
                <p>
                  {query
                    ? "Coba kata kunci lain atau periksa ejaanmu."
                    : filter === "today"
                      ? "Tambahkan satu tugas kecil untuk memulai harimu."
                      : filter === "completed"
                        ? "Tugas yang kamu selesaikan akan muncul di sini."
                        : "Tulis hal pertama yang ingin kamu selesaikan."}
                </p>
              </div>
            )}
          </div>

          <footer className="content-footer">
            <span>Dibuat untuk hari-hari yang lebih teratur</span>
            <span className="footer-mark">ritme<span>.</span> <Icon name="arrow" className="h-3.5 w-3.5" /></span>
          </footer>
        </div>
      </section>
    </main>
  );
}
