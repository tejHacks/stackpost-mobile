/** Posts are saved on the phone first, so writing works offline. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Platform, Post, Published } from '@/lib/markdown';

const KEY = 'stackpost.posts';
let posts: Post[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

async function persist() {
  await AsyncStorage.setItem(KEY, JSON.stringify(posts));
  emit();
}

export async function loadPosts(): Promise<Post[]> {
  if (!loaded) {
    try {
      const raw = await AsyncStorage.getItem(KEY);
      posts = raw ? JSON.parse(raw) : [];
    } catch {
      posts = [];
    }
    loaded = true;
    emit();
  }
  return posts;
}

export const getPost = (id: string) => posts.find((p) => p.id === id);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function savePost(input: { id?: string; title: string; body: string; tags: string[] }): Promise<Post> {
  await loadPosts();
  const now = Date.now();
  const existing = input.id ? getPost(input.id) : undefined;
  const post: Post = existing
    ? { ...existing, title: input.title, body: input.body, tags: input.tags, updatedAt: now }
    : { id: newId(), title: input.title, body: input.body, tags: input.tags, createdAt: now, updatedAt: now, published: {} };
  posts = existing ? posts.map((p) => (p.id === post.id ? post : p)) : [post, ...posts];
  await persist();
  return post;
}

export async function markPublished(id: string, platform: Platform, result: Omit<Published, 'at'>): Promise<void> {
  await loadPosts();
  posts = posts.map((p) =>
    p.id === id
      ? { ...p, published: { ...p.published, [platform]: { ...result, at: p.published[platform]?.at ?? Date.now() } } }
      : p,
  );
  await persist();
}

export async function deletePost(id: string): Promise<void> {
  await loadPosts();
  posts = posts.filter((p) => p.id !== id);
  await persist();
}

/** For tests. */
export function __reset() {
  posts = [];
  loaded = false;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** All posts, newest first. Loads from storage on first use. */
export function usePosts(): { posts: Post[]; ready: boolean } {
  const list = useSyncExternalStore(subscribe, () => posts);
  const [ready, setReady] = useState(loaded);
  useEffect(() => {
    loadPosts().then(() => setReady(true));
  }, []);
  return { posts: [...list].sort((a, b) => b.updatedAt - a.updatedAt), ready };
}

export function usePost(id: string | undefined): Post | undefined {
  const get = useCallback(() => (id ? getPost(id) : undefined), [id]);
  useEffect(() => {
    loadPosts();
  }, []);
  return useSyncExternalStore(subscribe, get);
}
