import type { MediaSourceItem } from "./types";

export function maskToken(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) return "••••••••";
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

export function toMediaSourceDto(record: {
  id: string;
  owner: string;
  repo: string;
  branch: string;
  folderLabel: string;
  token: string;
  enabled: boolean;
  ownerEmail: string;
  createdAt: Date;
  updatedAt: Date;
}): MediaSourceItem {
  const slug = `${record.owner}/${record.repo}`;
  return {
    id: record.id,
    owner: record.owner,
    repo: record.repo,
    slug,
    repoUrl: `https://github.com/${slug}`,
    branch: record.branch,
    folderLabel: record.folderLabel,
    hasToken: Boolean(record.token.trim()),
    tokenPreview: maskToken(record.token),
    enabled: record.enabled,
    ownerEmail: record.ownerEmail,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
