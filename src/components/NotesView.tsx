"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Eye,
  NotebookPen,
  PenLine,
  Pin,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import type { NoteItem } from "@/lib/types";

function renderInlineMarkdown(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-black/25 px-1.5 py-0.5 text-xs font-mono"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeMarkdownPreview({ content }: { content: string }) {
  const lines = content.split("\n");
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (line.startsWith("### ")) {
          return (
            <h3 key={i} className="pt-2 text-base font-bold">
              {renderInlineMarkdown(line.slice(4))}
            </h3>
          );
        }
        if (line.startsWith("## ")) {
          return (
            <h2 key={i} className="pt-2 text-lg font-bold">
              {renderInlineMarkdown(line.slice(3))}
            </h2>
          );
        }
        if (line.startsWith("# ")) {
          return (
            <h1 key={i} className="pt-2 text-xl font-bold">
              {renderInlineMarkdown(line.slice(2))}
            </h1>
          );
        }
        if (line.startsWith("> ")) {
          return (
            <blockquote
              key={i}
              className="border-l-2 pl-3 italic"
              style={{
                borderColor: "var(--accent)",
                color: "var(--text-secondary)",
              }}
            >
              {renderInlineMarkdown(line.slice(2))}
            </blockquote>
          );
        }
        if (line.startsWith("- [x] ") || line.startsWith("- [X] ")) {
          return (
            <div key={i} className="flex items-center gap-2">
              <input type="checkbox" checked readOnly className="accent-emerald-500" />
              <span className="line-through opacity-70">
                {renderInlineMarkdown(line.slice(6))}
              </span>
            </div>
          );
        }
        if (line.startsWith("- [ ] ")) {
          return (
            <div key={i} className="flex items-center gap-2">
              <input type="checkbox" readOnly />
              <span>{renderInlineMarkdown(line.slice(6))}</span>
            </div>
          );
        }
        if (line.startsWith("- ") || line.startsWith("* ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="accent-text">•</span>
              <span>{renderInlineMarkdown(line.slice(2))}</span>
            </div>
          );
        }
        if (!line.trim()) {
          return <div key={i} className="h-2" />;
        }
        return <p key={i}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
}

export function NotesView() {
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [previewMode, setPreviewMode] = useState(false);

  // Editor state
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/notes")
      .then((res) => (res.ok ? res.json() : { notes: [] }))
      .then((data) => {
        const list = (data.notes ?? []) as NoteItem[];
        setNotes(list);
        if (list.length > 0) {
          const first = list[0];
          setSelectedId(first.id);
          setTitle(first.title);
          setTags(first.tags);
          setContent(first.content);
          setIsPinned(first.isPinned);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.toLowerCase().includes(q)
    );
  }, [notes, query]);

  const selectNote = (note: NoteItem) => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    setSelectedId(note.id);
    setTitle(note.title);
    setTags(note.tags);
    setContent(note.content);
    setIsPinned(note.isPinned);
    setSaveState("idle");
  };

  const persistNote = useCallback(
    async (
      id: string,
      payload: { title: string; content: string; tags: string; isPinned: boolean }
    ) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/notes/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          setNotes((prev) =>
            prev
              .map((n) => (n.id === id ? data.note : n))
              .sort((a, b) => {
                if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
                return (
                  new Date(b.updatedAt).getTime() -
                  new Date(a.updatedAt).getTime()
                );
              })
          );
          setSaveState("saved");
        }
      } catch {
        setSaveState("idle");
      }
    },
    []
  );

  const scheduleAutoSave = (
    nextTitle: string,
    nextContent: string,
    nextTags: string,
    nextPinned: boolean
  ) => {
    if (!selectedId) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    setSaveState("saving");
    autoSaveTimerRef.current = setTimeout(() => {
      void persistNote(selectedId, {
        title: nextTitle,
        content: nextContent,
        tags: nextTags,
        isPinned: nextPinned,
      });
    }, 650);
  };

  const handleCreateNote = async () => {
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "New Personal Note",
        content: "# New Note\n\nWrite lyrics, thoughts, or reminders here...",
        tags: "",
        isPinned: false,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const created = data.note as NoteItem;
      setNotes((prev) => [created, ...prev]);
      selectNote(created);
      setPreviewMode(false);
    }
  };

  const handleDeleteNote = async (id: string) => {
    const res = await fetch(`/api/notes/${id}`, { method: "DELETE" });
    if (res.ok) {
      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);
      if (selectedId === id) {
        if (remaining.length > 0) {
          selectNote(remaining[0]);
        } else {
          setSelectedId(null);
          setTitle("");
          setTags("");
          setContent("");
          setIsPinned(false);
        }
      }
    }
  };

  const handleTogglePin = () => {
    if (!selectedId) return;
    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    void persistNote(selectedId, {
      title,
      content,
      tags,
      isPinned: nextPinned,
    });
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left Note List Sidebar */}
      <aside className="glass-panel flex flex-col rounded-2xl p-4 lg:col-span-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Personal Notes</h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {notes.length} notes • Markdown supported
            </p>
          </div>
          <button
            type="button"
            onClick={handleCreateNote}
            className="accent-bg inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            New
          </button>
        </div>

        <div className="relative mb-3">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes or tags..."
            className="w-full rounded-xl border py-2 pl-9 pr-3 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
          {!loading && filtered.length === 0 && (
            <div className="py-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
              No notes yet. Click &ldquo;New&rdquo; to create one.
            </div>
          )}
          {filtered.map((note) => {
            const active = note.id === selectedId;
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => selectNote(note)}
                className={`glass-card w-full rounded-xl p-3 text-left ${
                  active ? "accent-soft" : ""
                }`}
                style={active ? { borderColor: "var(--accent)" } : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold">{note.title}</p>
                  {note.isPinned && (
                    <Pin className="h-3.5 w-3.5 shrink-0 accent-text" />
                  )}
                </div>
                <p
                  className="mt-1 line-clamp-2 text-xs"
                  style={{ color: "var(--text-secondary)" }}
                >
                  {note.content || "Empty note"}
                </p>
                <div
                  className="mt-2 flex items-center justify-between text-[11px]"
                  style={{ color: "var(--text-muted)" }}
                >
                  <span className="truncate">{note.tags || "No tags"}</span>
                  <span>
                    {new Date(note.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Right Editor / Preview Workspace */}
      <section className="glass-panel flex min-h-[65vh] flex-col rounded-2xl p-5 lg:col-span-8">
        {selectedNote ? (
          <>
            {/* Editor Toolbar */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                <span>
                  Updated{" "}
                  {new Date(selectedNote.updatedAt).toLocaleString()}
                </span>
                {saveState === "saving" && <span>• Auto-saving...</span>}
                {saveState === "saved" && (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    • <Check className="h-3 w-3" /> Saved
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewMode((p) => !p)}
                  className="glass-card inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
                >
                  {previewMode ? (
                    <>
                      <PenLine className="h-3.5 w-3.5" />
                      Edit
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleTogglePin}
                  className={`glass-card inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                    isPinned ? "accent-soft" : ""
                  }`}
                >
                  <Pin className="h-3.5 w-3.5" />
                  {isPinned ? "Pinned" : "Pin"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    persistNote(selectedNote.id, {
                      title,
                      content,
                      tags,
                      isPinned,
                    })
                  }
                  className="accent-bg inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNote(selectedNote.id)}
                  className="glass-card rounded-lg p-1.5 text-rose-400 hover:text-rose-300"
                  title="Delete note"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Title & Tags */}
            <div className="mb-3 space-y-2">
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  scheduleAutoSave(next, content, tags, isPinned);
                }}
                placeholder="Note title..."
                className="w-full bg-transparent text-xl font-bold outline-none"
              />
              <input
                type="text"
                value={tags}
                onChange={(e) => {
                  const next = e.target.value;
                  setTags(next);
                  scheduleAutoSave(title, content, next, isPinned);
                }}
                placeholder="Tags (comma-separated, e.g. lyrics, ideas, reminders)"
                className="w-full rounded-lg border px-3 py-1.5 text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              />
            </div>

            {/* Editor or Markdown Preview */}
            {previewMode ? (
              <div
                className="flex-1 overflow-y-auto rounded-xl border p-4"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <SafeMarkdownPreview content={content} />
              </div>
            ) : (
              <textarea
                value={content}
                onChange={(e) => {
                  const next = e.target.value;
                  setContent(next);
                  scheduleAutoSave(title, next, tags, isPinned);
                }}
                placeholder="Write Markdown notes, lyrics, thoughts, or checklists (- [ ] task)..."
                className="flex-1 resize-none rounded-xl border p-4 font-mono text-sm leading-relaxed outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            )}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <NotebookPen
              className="mb-3 h-12 w-12"
              style={{ color: "var(--text-muted)" }}
            />
            <p className="text-base font-semibold">Select or create a note</p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
              Your notes are privately persisted in SQLite and protected behind
              your 2-email whitelist.
            </p>
            <button
              type="button"
              onClick={handleCreateNote}
              className="accent-bg mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Create First Note
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
