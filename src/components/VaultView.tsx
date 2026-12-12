"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FolderLock,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { VaultLinkItem } from "@/lib/types";
import { useThemeSettings } from "./ThemeSettingsContext";

const CATEGORY_PRESETS = [
  "Google Drive",
  "Mega",
  "Terabox",
  "OneDrive",
  "Media",
  "Documents",
  "General",
];

export function VaultView() {
  const [links, setLinks] = useState<VaultLinkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState("Google Drive");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { settings } = useThemeSettings();

  const loadLinks = async () => {
    try {
      const res = await fetch("/api/vault");
      if (!res.ok) throw new Error("Failed to load links.");
      const data = await res.json();
      setLinks(data.links ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading vault.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLinks();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(links.map((l) => l.category));
    return ["ALL", ...Array.from(set).sort()];
  }, [links]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return links.filter((item) => {
      if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [links, query, categoryFilter]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setUrl("");
    setCategory("Google Drive");
    setDescription("");
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = editingId ? `/api/vault/${editingId}` : "/api/vault";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url, category, description }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save link.");
      }

      if (editingId) {
        setLinks((prev) =>
          prev.map((item) => (item.id === editingId ? data.link : item))
        );
      } else {
        setLinks((prev) => [data.link, ...prev]);
      }

      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save link.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: VaultLinkItem) => {
    setEditingId(item.id);
    setName(item.name);
    setUrl(item.url);
    setCategory(item.category);
    setDescription(item.description);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/vault/${id}`, { method: "DELETE" });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      if (editingId === id) resetForm();
    }
  };

  const handleCopy = async (item: VaultLinkItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((cur) => (cur === item.id ? null : cur)), 1800);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Add/Edit Form */}
      <section className="glass-panel rounded-2xl p-5 md:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              External Storage & Link Vault
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Organize Google Drive, Mega, Terabox, and private cloud links
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              <X className="h-3.5 w-3.5" />
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              File / Resource Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Family Backup Archive 2026"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-5">
            <label className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              URL / Link *
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-3">
            <label className="mb-1 block text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
              Category / Tag
            </label>
            <input
              type="text"
              list="vault-category-presets"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Google Drive"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
            <datalist id="vault-category-presets">
              {CATEGORY_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-9">
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description or notes about this link..."
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="submit"
              disabled={submitting}
              className="accent-bg flex h-full w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting
                ? "Saving..."
                : editingId
                ? "Update Link"
                : "Save to Vault"}
            </button>
          </div>
        </form>

        {error && (
          <p className="mt-3 text-sm text-rose-400">{error}</p>
        )}
      </section>

      {/* Search & Category Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved links..."
            className="w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm outline-none"
            style={{
              backgroundColor: "var(--bg-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                categoryFilter === cat ? "accent-bg" : "glass-card"
              }`}
            >
              {cat === "ALL" ? "All" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Links List / Grid */}
      {!loading && filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <FolderLock
            className="mx-auto mb-3 h-10 w-10"
            style={{ color: "var(--text-muted)" }}
          />
          <p className="font-medium">No links saved yet</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Add your Google Drive, Mega, Terabox, or custom URLs above.
          </p>
        </div>
      ) : (
        <div
          className={
            settings.viewDensity === "grid"
              ? "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              : "space-y-2.5"
          }
        >
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`glass-card flex flex-col justify-between gap-3 rounded-2xl p-4 ${
                settings.viewDensity === "compact"
                  ? "sm:flex-row sm:items-center"
                  : ""
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="accent-soft rounded-md px-2 py-0.5 text-[11px] font-semibold">
                    {item.category}
                  </span>
                  <span
                    className="text-[11px]"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="truncate text-sm font-semibold">{item.name}</h3>
                <p
                  className="truncate text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  {item.url}
                </p>
                {item.description && (
                  <p
                    className="line-clamp-2 text-xs"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.description}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="accent-bg inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy(item)}
                  className="glass-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  title="Edit"
                  className="glass-card rounded-lg p-1.5"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.id)}
                  title="Delete"
                  className="glass-card rounded-lg p-1.5 text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
