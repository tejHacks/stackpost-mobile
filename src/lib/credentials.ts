/**
 * API tokens live in the iOS Keychain / Android Keystore, never in AsyncStorage,
 * never in logs, and never in device backups (THIS_DEVICE_ONLY).
 */
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type SecretKey = 'githubToken' | 'devtoKey' | 'hashnodeToken' | 'mediumToken';

const OPTIONS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const key = (k: SecretKey) => `stackpost.${k}`;

export async function getSecret(k: SecretKey): Promise<string | null> {
  return SecureStore.getItemAsync(key(k), OPTIONS);
}

export async function setSecret(k: SecretKey, value: string): Promise<void> {
  const v = value.trim();
  if (v) await SecureStore.setItemAsync(key(k), v, OPTIONS);
  else await SecureStore.deleteItemAsync(key(k), OPTIONS);
}

/** Non-secret settings (repo names, publication id) can go in plain storage. */
export type Settings = {
  owner: string;
  repo: string;
  branch: string;
  dir: string;
  siteUrl: string;
  hashnodePublicationId: string;
  draftsWherePossible: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  owner: 'tejHacks',
  repo: 'blog',
  branch: 'main',
  dir: 'content/posts',
  siteUrl: 'https://tejhacks.github.io/blog',
  hashnodePublicationId: '',
  draftsWherePossible: false,
};

const SETTINGS_KEY = 'stackpost.settings';

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

/** Masks a token for display: "ghp_…9f2a". */
export function mask(token: string | null): string {
  if (!token) return 'Not set';
  return token.length <= 8 ? '••••' : `${token.slice(0, 4)}…${token.slice(-4)}`;
}
