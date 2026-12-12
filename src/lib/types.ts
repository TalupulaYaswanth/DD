export type MediaKind = "audio" | "image";

export interface MediaItem {
  id: string;
  name: string;
  displayName: string;
  relativePath: string;
  folder: string;
  extension: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  modifiedAt: string;
  streamUrl: string;
  downloadUrl: string;
}

export interface MediaListResponse {
  songs: MediaItem[];
  photos: MediaItem[];
  stats: {
    totalSongs: number;
    totalPhotos: number;
    totalAudioBytes: number;
    totalPhotoBytes: number;
    mediaFolderName: string;
  };
}

export interface VaultLinkItem {
  id: string;
  name: string;
  url: string;
  category: string;
  description: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  tags: string;
  isPinned: boolean;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}

export type ThemeMode = "dark" | "light";
export type AccentColor = "emerald" | "violet" | "amber" | "rose";
export type ViewDensity = "grid" | "compact";
export type SidebarPosition = "left" | "right";

export interface UserSettingsData {
  themeMode: ThemeMode;
  accentColor: AccentColor;
  viewDensity: ViewDensity;
  dashboardTitle: string;
  sidebarCollapsed: boolean;
  sidebarPosition: SidebarPosition;
}

export interface MediaSourceItem {
  id: string;
  owner: string;
  repo: string;
  slug: string;
  repoUrl: string;
  branch: string;
  folderLabel: string;
  hasToken: boolean;
  tokenPreview: string;
  enabled: boolean;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
}
