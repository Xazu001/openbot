import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { createSignal } from "solid-js";

const PINNED_MODELS_STORAGE_PREFIX = "openbot:pinned-models:";
const LEGACY_PINNED_MODELS_STORAGE_KEY = "openbot:pinned-models";

const unsavedPreferences = new Map<string, string[]>();
const [revision, setRevision] = createSignal(0);

function storageKey(serverId: string): string {
  return `${PINNED_MODELS_STORAGE_PREFIX}${encodeURIComponent(serverId)}`;
}

function readPinnedModels(serverId: string): string[] {
  const unsaved = unsavedPreferences.get(serverId);
  if (unsaved) return unsaved;
  try {
    const stored = window.localStorage.getItem(storageKey(serverId));
    const legacy = serverId === LOCAL_SERVER_ID ? window.localStorage.getItem(LEGACY_PINNED_MODELS_STORAGE_KEY) : null;
    const value = JSON.parse(stored ?? legacy ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((key): key is string => typeof key === "string");
  } catch {
    return [];
  }
}

function writePinnedModels(serverId: string, keys: string[]): void {
  try {
    window.localStorage.setItem(storageKey(serverId), JSON.stringify(keys));
    unsavedPreferences.delete(serverId);
  } catch {
    unsavedPreferences.set(serverId, keys);
  }
  setRevision((value) => value + 1);
}

function readStorageIntoSignal(event: StorageEvent): void {
  if (
    event.key !== null &&
    event.key !== LEGACY_PINNED_MODELS_STORAGE_KEY &&
    !event.key.startsWith(PINNED_MODELS_STORAGE_PREFIX)
  )
    return;
  setRevision((value) => value + 1);
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", readStorageIntoSignal);
  import.meta.hot?.dispose(() => {
    window.removeEventListener("storage", readStorageIntoSignal);
  });
}

export function usePinnedModels(serverId: () => string): () => string[] {
  return () => {
    revision();
    return readPinnedModels(serverId());
  };
}

export function togglePinnedModel(serverId: string, provider: string, modelId: string): void {
  const key = `${provider}:${modelId}`;
  const current = readPinnedModels(serverId);
  const next = current.includes(key) ? current.filter((candidate) => candidate !== key) : [...current, key];
  writePinnedModels(serverId, next);
}
