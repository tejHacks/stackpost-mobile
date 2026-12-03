/** Development shortcut: open exp://…/--/dev-demo to load sample posts for screenshots. Does nothing in release builds. */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { loadPosts, markPublished, savePost } from '@/data/posts';

const SAMPLES = [
  {
    title: 'Offline-first sync with Firebase in React Native',
    tags: ['reactnative', 'firebase', 'mobile'],
    body: '## Why offline first\n\nPeople train in places with bad signal. The app saves to the phone first and syncs when it can.\n\n```ts\nawait setDoc(doc(db, "users", uid), { state, updatedAt: serverTimestamp() });\n```\n\n- Merge on first sign-in\n- Last write wins after that',
    live: ['blog', 'devto', 'hashnode'] as const,
  },
  {
    title: 'Row locks: how BizDesk stops two tills overselling',
    tags: ['laravel', 'php', 'database'],
    body: 'Two cashiers sell the last bag of rice at the same moment. Who wins?\n\nA transaction with `lockForUpdate()` makes the second sale wait and then fail cleanly with a 409.',
    live: ['blog', 'devto'] as const,
  },
  {
    title: 'Building a camo pattern with plain Views',
    tags: ['reactnative', 'design'],
    body: 'No images, no SVG: just rotated Views with uneven corner radii.',
    live: ['blog'] as const,
  },
  {
    title: 'What I learned shipping 10 apps in a year',
    tags: ['career', 'indiehacking'],
    body: 'Draft. Ship small, ship often, write it down.',
    live: [] as const,
  },
];

export default function DevDemo() {
  const { open } = useLocalSearchParams<{ open?: string }>();
  useEffect(() => {
    (async () => {
      const existing = await loadPosts();
      if (open === 'post' && existing[0]) return router.replace(`/post/${existing[0].id}`);
      if (__DEV__ && existing.length === 0) {
        for (const s of [...SAMPLES].reverse()) {
          const post = await savePost({ title: s.title, body: s.body, tags: [...s.tags] });
          for (const p of s.live) await markPublished(post.id, p, { url: `https://example.com/${p}/${post.id}` });
        }
      }
      router.replace('/');
    })();
  }, [open]);
  return null;
}
