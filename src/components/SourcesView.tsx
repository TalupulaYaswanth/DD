"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Edit3,
  ExternalLink,
  Eye,
  Folder,
  GitBranch,
  Lock,
  Music,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import type { MediaSourceItem } from "@/lib/types";
import { useThemeSettings } from "./ThemeSettingsContext";

interface TestResult {
  ok: boolean;
  branch?: string;
  audioCount?: number;
  photoCount?: number;
  totalFiles?: number;
  error?: string;
}

export function SourcesView() {
  const [sources, setSources] = useState<MediaSourceItem[]>([]);
  const [hasEnvToken, setHasEnvToken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [repoUrl, setRepoUrl] = useState("");
  const [folderLabel, setFolderLabel] = useState("");
  const [token, setToken] = useState("");
  const [branch, setBranch] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [clearSavedToken, setClearSavedToken] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Connection test state
  const [testingForm, setTestingForm] = useState(false);
  const [formTestResult, setFormTestResult] = useState<TestResult | null>(null);
  const [testingRowId, setTestingRowId] = useState<string | null>(null);
  const [rowTestResults, setRowTestResults] = useState<Record<string, TestResult>>({});

  const { settings } = useThemeSettings();

  const loadSources = async () => {
    try {
      const res = await fetch("/api/sources");
      if (!res.ok) throw new Error("Failed to load GitHub sources.");
      const data = await res.json();
      setSources(data.sources ?? []);
      setHasEnvToken(Boolean(data.hasEnvToken));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading sources.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSources();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setRepoUrl("");
    setFolderLabel("");
    setToken("");
    setBranch("");
    setShowToken(false);
    setClearSavedToken(false);
    setError(null);
    setFormTestResult(null);
  };

  const handleTestForm = async () => {
    setError(null);
    setFormTestResult(null);
    setTestingForm(true);

    try {
      const res = await fetch("/api/sources/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId ?? undefined,
          repoUrl,
          branch,
          token,
          clearToken: clearSavedToken,
        }),
      });
      const data = (await res.json()) as TestResult & { error?: string };
      if (!res.ok) {
        setFormTestResult({
          ok: false,
          error: data.error || "Unable to test repository.",
        });
      } else {
        setFormTestResult(data);
      }
    } catch (err) {
      setFormTestResult({
        ok: false,
        error: err instanceof Error ? err.message : "Connection test failed.",
      });
    } finally {
      setTestingForm(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = editingId ? `/api/sources/${editingId}` : "/api/sources";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoUrl,
          folderLabel,
          branch,
          token,
          clearToken: clearSavedToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save GitHub repository.");
      }

      if (editingId) {
        setSources((prev) =>
          prev.map((item) => (item.id === editingId ? data.source : item))
        );
      } else {
        setSources((prev) => [...prev, data.source]);
      }

      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save GitHub repository."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: MediaSourceItem) => {
    setEditingId(item.id);
    setRepoUrl(item.repoUrl);
    setFolderLabel(item.folderLabel);
    setBranch(item.branch);
    setToken("");
    setClearSavedToken(false);
    setError(null);
    setFormTestResult(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleEnabled = async (item: MediaSourceItem) => {
    setError(null);
    const res = await fetch(`/api/sources/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !item.enabled }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.source) {
      setSources((prev) =>
        prev.map((s) => (s.id === item.id ? data.source : s))
      );
    } else {
      setError(data?.error || "Failed to update repository status.");
    }
  };

  const handleTestRow = async (item: MediaSourceItem) => {
    setTestingRowId(item.id);
    try {
      const res = await fetch("/api/sources/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      });
      const data = (await res.json()) as TestResult;
      setRowTestResults((prev) => ({ ...prev, [item.id]: data }));
    } catch (err) {
      setRowTestResults((prev) => ({
        ...prev,
        [item.id]: {
          ok: false,
          error: err instanceof Error ? err.message : "Test failed.",
        },
      }));
    } finally {
      setTestingRowId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    const res = await fetch(`/api/sources/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSources((prev) => prev.filter((s) => s.id !== id));
      if (editingId === id) resetForm();
    } else {
      const data = await res.json().catch(() => null);
      setError(data?.error || "Failed to delete repository.");
    }
  };

  const editingItem = editingId
    ? sources.find((s) => s.id === editingId) ?? null
    : null;

  return (
    <div className="space-y-6">
      {/* Header + Add/Edit Form */}
      <section className="glass-panel rounded-2xl p-5 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold tracking-tight">
              GitHub Media Repositories
            </h2>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Connect private or public GitHub repos to stream songs &amp; photos
              under your chosen folder name
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/songs"
              className="glass-card inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium"
            >
              <Music className="h-3.5 w-3.5 accent-text" />
              Open Songs
            </Link>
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
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              GitHub Repo Link *
            </label>
            <input
              type="text"
              required
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/TalupulaYaswanth/songs-part1"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-4">
            <label
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              Folder Name to Show *
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={folderLabel}
              onChange={(e) => setFolderLabel(e.target.value)}
              placeholder="e.g. Telugu Songs Part 1"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-3">
            <label
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              Branch (Optional)
            </label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="Auto (default branch)"
              className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
              style={{
                backgroundColor: "var(--bg-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <div className="md:col-span-7">
            <label
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--text-secondary)" }}
            >
              GitHub Access Token{" "}
              <span style={{ color: "var(--text-muted)" }}>
                {editingItem?.hasToken
                  ? `(Saved: ${editingItem.tokenPreview} — leave blank to keep)`
                  : hasEnvToken
                  ? "(Optional — server GITHUB_TOKEN fallback is active)"
                  : "(Required for private repos: Contents Read-only)"}
              </span>
            </label>
            <div className="relative">
              <input
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  if (e.target.value) setClearSavedToken(false);
                }}
                placeholder={
                  editingItem?.hasToken
                    ? "Enter new token to replace saved one..."
                    : "github_pat_..."
                }
                autoComplete="new-password"
                className="w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                title={showToken ? "Hide token" : "Show token"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 opacity-70 hover:opacity-100"
              >
                <Eye className="h-4 w-4" />
              </button>
            </div>
            {editingItem?.hasToken && (
              <label
                className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                <input
                  type="checkbox"
                  checked={clearSavedToken}
                  onChange={(e) => {
                    setClearSavedToken(e.target.checked);
                    if (e.target.checked) setToken("");
                  }}
                />
                Remove saved token
              </label>
            )}
          </div>

          <div className="flex items-end gap-2 md:col-span-5">
            <button
              type="button"
              onClick={handleTestForm}
              disabled={testingForm || !repoUrl.trim()}
              className="glass-card flex h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-medium disabled:opacity-50"
            >
              <RotateCcw
                className={`h-4 w-4 ${testingForm ? "animate-spin" : ""}`}
              />
              {testingForm ? "Testing..." : "Test"}
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="accent-bg flex h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting
                ? "Saving..."
                : editingId
                ? "Update Repo"
                : "Add Repo to Library"}
            </button>
          </div>
        </form>

        {formTestResult && (
          <div
            className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
              formTestResult.ok
                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                : "border-rose-500/35 bg-rose-500/10 text-rose-300"
            }`}
          >
            {formTestResult.ok ? (
              <span>
                Connected to branch <strong>{formTestResult.branch}</strong> —
                found <strong>{formTestResult.audioCount}</strong> audio files
                and <strong>{formTestResult.photoCount}</strong> photos.
              </span>
            ) : (
              <span>{formTestResult.error}</span>
            )}
          </div>
        )}

        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
      </section>

      {/* Info Banner */}
      <div
        className="flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs"
        style={{
          borderColor: "var(--border-subtle)",
          backgroundColor: "var(--bg-input)",
          color: "var(--text-secondary)",
        }}
      >
        <Lock className="mt-0.5 h-4 w-4 shrink-0 accent-text" />
        <p>
          Tokens are stored on the server and never sent back to the browser in
          full. Any enabled repository here is merged directly into{" "}
          <strong>Music &amp; Songs</strong> and{" "}
          <strong>Photo Gallery</strong> under the folder name you set.
        </p>
      </div>

      {/* Configured Repos List */}
      {!loading && sources.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center">
          <GitBranch
            className="mx-auto mb-3 h-10 w-10"
            style={{ color: "var(--text-muted)" }}
          />
          <p className="font-medium">No GitHub repos added from dashboard yet</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>
            Add a GitHub repository link, folder name, and token above to start
            streaming its songs and photos.
          </p>
        </div>
      ) : (
        <div
          className={
            settings.viewDensity === "grid"
              ? "grid grid-cols-1 gap-4 md:grid-cols-2"
              : "space-y-2.5"
          }
        >
          {sources.map((item) => {
            const testResult = rowTestResults[item.id];
            return (
              <div
                key={item.id}
                className="glass-card flex flex-col justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="accent-soft inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold">
                      <Folder className="h-3 w-3" />
                      {item.folderLabel}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                        item.enabled
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-zinc-500/20 text-zinc-400"
                      }`}
                    >
                      {item.enabled ? "Active" : "Paused"}
                    </span>
                    <span
                      className="rounded-md px-2 py-0.5 text-[11px]"
                      style={{
                        backgroundColor: "var(--bg-input)",
                        color: "var(--text-muted)",
                      }}
                    >
                      {item.hasToken
                        ? `Token: ${item.tokenPreview}`
                        : hasEnvToken
                        ? "Using env GITHUB_TOKEN"
                        : "Public / No Token"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <GitBranch
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--text-muted)" }}
                    />
                    <h3 className="truncate text-sm font-semibold">
                      {item.slug}
                    </h3>
                    {item.branch && (
                      <span
                        className="text-xs"
                        style={{ color: "var(--text-muted)" }}
                      >
                        @{item.branch}
                      </span>
                    )}
                  </div>

                  <p
                    className="truncate text-xs"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {item.repoUrl}
                  </p>

                  {testResult && (
                    <p
                      className={`text-xs ${
                        testResult.ok ? "text-emerald-300" : "text-rose-400"
                      }`}
                    >
                      {testResult.ok
                        ? `OK (${testResult.branch}): ${testResult.audioCount} songs, ${testResult.photoCount} photos`
                        : testResult.error}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTestRow(item)}
                    disabled={testingRowId === item.id}
                    className="glass-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`h-3.5 w-3.5 ${
                        testingRowId === item.id ? "animate-spin" : ""
                      }`}
                    />
                    {testingRowId === item.id ? "Testing..." : "Test"}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleEnabled(item)}
                    className="glass-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {item.enabled ? "Pause" : "Enable"}
                  </button>

                  <a
                    href={item.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-card inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    GitHub
                  </a>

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
            );
          })}
        </div>
      )}
    </div>
  );
}
