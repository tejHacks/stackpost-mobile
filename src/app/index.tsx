import { Link, router, Stack } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { s, usePalette } from '@/components/theme';
import { usePosts } from '@/data/posts';
import { PLATFORM_LABEL, summary, type Platform } from '@/lib/markdown';

function ago(ts: number): string {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function Home() {
  const c = usePalette();
  const { posts, ready } = usePosts();

  return (
    <View style={[s.screen, { backgroundColor: c.bg }]}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/settings" asChild>
              <Pressable accessibilityRole="button" hitSlop={10}>
                <Text style={{ color: c.accent, fontSize: 15 }}>Accounts</Text>
              </Pressable>
            </Link>
          ),
        }}
      />
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        ListEmptyComponent={
          ready ? (
            <View style={{ alignItems: 'center', marginTop: 80, paddingHorizontal: 24 }}>
              <Text style={[s.h1, { color: c.text }]}>Write once, post everywhere</Text>
              <Text style={{ color: c.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 }}>
                Drafts stay on your phone. When you&apos;re ready, publish to your blog and cross-post to dev.to, Hashnode and Medium with one canonical link.
              </Text>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const live = (Object.keys(item.published) as Platform[]).map((k) => PLATFORM_LABEL[k]);
          return (
            <Pressable
              onPress={() => router.push(`/post/${item.id}`)}
              style={{ backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 10 }}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${live.length ? 'published to ' + live.join(', ') : 'draft'}`}
            >
              <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }} numberOfLines={2}>{item.title || 'Untitled'}</Text>
              <Text style={{ color: c.muted, marginTop: 4, lineHeight: 20 }} numberOfLines={2}>{summary(item.body, 140)}</Text>
              <Text style={[s.small, { color: c.muted, marginTop: 8 }]}>
                {live.length ? `Live on ${live.join(' · ')}` : 'Draft'} · {ago(item.updatedAt)}
              </Text>
            </Pressable>
          );
        }}
      />
      <Pressable
        onPress={() => router.push('/compose')}
        accessibilityRole="button"
        accessibilityLabel="Write a new post"
        style={[s.button, { position: 'absolute', right: 20, bottom: 36, backgroundColor: c.accent, paddingHorizontal: 22, paddingVertical: 14 }]}
      >
        <Text style={[s.buttonText, { color: c.accentText }]}>＋ Write</Text>
      </Pressable>
    </View>
  );
}
