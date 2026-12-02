import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { s, usePalette } from '@/components/theme';
import { deletePost, markPublished, usePost } from '@/data/posts';
import { getSecret, loadSettings, type Settings } from '@/lib/credentials';
import { PLATFORM_LABEL, slugify, summary, wordCount, type Platform } from '@/lib/markdown';
import {
  blogPostUrl,
  MEDIUM_IMPORT_URL,
  publishToBlog,
  publishToDevto,
  publishToHashnode,
  publishToMedium,
} from '@/lib/publishers';

type Status = { state: 'idle' | 'working' | 'done' | 'error'; message?: string };
const ORDER: Platform[] = ['blog', 'devto', 'hashnode', 'medium'];

export default function PublishScreen() {
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [connected, setConnected] = useState<Record<Platform, boolean>>({ blog: false, devto: false, hashnode: false, medium: false });
  const [selected, setSelected] = useState<Record<Platform, boolean>>({ blog: true, devto: true, hashnode: true, medium: false });
  const [status, setStatus] = useState<Partial<Record<Platform, Status>>>({});
  const busy = Object.values(status).some((x) => x?.state === 'working');

  useEffect(() => {
    (async () => {
      const cfg = await loadSettings();
      setSettings(cfg);
      const [gh, dt, hn, md] = await Promise.all([getSecret('githubToken'), getSecret('devtoKey'), getSecret('hashnodeToken'), getSecret('mediumToken')]);
      const conn = { blog: !!gh, devto: !!dt, hashnode: !!hn && !!cfg.hashnodePublicationId, medium: !!md };
      setConnected(conn);
      setSelected((sel) => ({ blog: sel.blog && conn.blog, devto: sel.devto && conn.devto, hashnode: sel.hashnode && conn.hashnode, medium: conn.medium }));
    })();
  }, []);

  if (!post || !settings) return <ActivityIndicator style={{ marginTop: 40 }} />;

  const canonical = post.published.blog?.url ?? (connected.blog ? blogPostUrl(settings, slugify(post.title)) : undefined);

  const publish = async () => {
    const targets = ORDER.filter((p) => selected[p] && !(p !== 'blog' && post.published[p]));
    if (!targets.length) return;
    let canonicalUrl = post.published.blog?.url;

    for (const p of targets) {
      setStatus((st) => ({ ...st, [p]: { state: 'working' } }));
      try {
        let result;
        if (p === 'blog') {
          result = await publishToBlog(post, { ...settings, token: (await getSecret('githubToken'))! });
          canonicalUrl = result.url;
        } else if (p === 'devto') {
          result = await publishToDevto(post, (await getSecret('devtoKey'))!, { canonicalUrl, draft: settings.draftsWherePossible });
        } else if (p === 'hashnode') {
          result = await publishToHashnode(post, { token: (await getSecret('hashnodeToken'))!, publicationId: settings.hashnodePublicationId }, { canonicalUrl });
        } else {
          result = await publishToMedium(post, (await getSecret('mediumToken'))!, { canonicalUrl, draft: settings.draftsWherePossible });
        }
        await markPublished(post.id, p, result);
        setStatus((st) => ({ ...st, [p]: { state: 'done' } }));
      } catch (e) {
        setStatus((st) => ({ ...st, [p]: { state: 'error', message: e instanceof Error ? e.message : 'Something went wrong.' } }));
      }
    }
  };

  const remove = () =>
    Alert.alert('Delete this post?', 'It is removed from this phone only. Anything already published stays online.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deletePost(post.id); router.back(); } },
    ]);

  const pending = ORDER.filter((p) => selected[p] && !(p !== 'blog' && post.published[p]));

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 48 }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable onPress={() => router.push({ pathname: '/compose', params: { id: post.id } })} hitSlop={10} accessibilityRole="button">
              <Text style={{ color: c.accent, fontSize: 16 }}>Edit</Text>
            </Pressable>
          ),
        }}
      />
      <Text style={[s.h1, { color: c.text }]}>{post.title}</Text>
      <Text style={{ color: c.muted, marginTop: 6, lineHeight: 21 }}>{summary(post.body, 220)}</Text>
      <Text style={[s.small, { color: c.muted, marginTop: 8 }]}>
        {wordCount(post.body)} words{post.tags.length ? ' · ' + post.tags.map((t) => '#' + t).join(' ') : ''}
      </Text>

      <Text style={[s.label, { color: c.text, marginTop: 24 }]}>Publish to</Text>
      <View style={{ backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14 }}>
        {ORDER.map((p, i) => {
          const done = post.published[p];
          const st = status[p];
          const locked = p !== 'blog' && !!done;
          return (
            <View key={p} style={{ padding: 14, borderTopWidth: i ? 1 : 0, borderColor: c.border }}>
              <View style={[s.row, { justifyContent: 'space-between' }]}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{PLATFORM_LABEL[p]}</Text>
                  <Text style={[s.small, { color: st?.state === 'error' ? c.danger : c.muted, marginTop: 2 }]}>
                    {st?.state === 'working'
                      ? 'Publishing…'
                      : st?.state === 'error'
                        ? st.message
                        : done
                          ? p === 'blog' ? 'Live. Publishing again updates it.' : 'Live'
                          : !connected[p]
                            ? p === 'medium' ? 'No API token: use Import below' : 'Add your token in Accounts'
                            : p === 'blog' ? 'The original; others link back to it' : 'Links back to your blog post'}
                  </Text>
                  {done ? (
                    <Pressable onPress={() => WebBrowser.openBrowserAsync(done.url)} accessibilityRole="link">
                      <Text style={[s.small, { color: c.accent, marginTop: 4 }]} numberOfLines={1}>{done.url}</Text>
                    </Pressable>
                  ) : null}
                </View>
                {st?.state === 'working' ? (
                  <ActivityIndicator />
                ) : (
                  <Switch
                    value={!locked && selected[p] && connected[p]}
                    disabled={locked || !connected[p] || busy}
                    onValueChange={(v) => setSelected((x) => ({ ...x, [p]: v }))}
                    accessibilityLabel={`Publish to ${PLATFORM_LABEL[p]}`}
                  />
                )}
              </View>
            </View>
          );
        })}
      </View>

      <Pressable
        onPress={publish}
        disabled={busy || !pending.length}
        style={[s.button, { backgroundColor: busy || !pending.length ? c.border : c.accent, marginTop: 16 }]}
        accessibilityRole="button"
      >
        <Text style={[s.buttonText, { color: busy || !pending.length ? c.muted : c.accentText }]}>
          {busy ? 'Publishing…' : pending.length ? `Publish to ${pending.map((p) => PLATFORM_LABEL[p]).join(', ')}` : 'Nothing selected'}
        </Text>
      </Pressable>

      {!post.published.medium ? (
        <View style={{ marginTop: 24, backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14, padding: 14 }}>
          <Text style={{ color: c.text, fontWeight: '600' }}>Medium without a token</Text>
          <Text style={[s.small, { color: c.muted, marginTop: 4, lineHeight: 18 }]}>
            Publish to your blog first, then import that link on Medium. Medium copies the post and credits your blog as the original.
          </Text>
          <View style={[s.row, { marginTop: 10, gap: 8, flexWrap: 'wrap' }]}>
            <Pressable
              disabled={!post.published.blog}
              onPress={async () => {
                await Clipboard.setStringAsync(post.published.blog!.url);
                await WebBrowser.openBrowserAsync(MEDIUM_IMPORT_URL);
              }}
              style={[s.chip, { borderColor: post.published.blog ? c.accent : c.border }]}
              accessibilityRole="button"
            >
              <Text style={{ color: post.published.blog ? c.accent : c.muted }}>Copy link & open Medium import</Text>
            </Pressable>
            <Pressable
              onPress={() => Clipboard.setStringAsync(`# ${post.title}\n\n${post.body}`)}
              style={[s.chip, { borderColor: c.border }]}
              accessibilityRole="button"
            >
              <Text style={{ color: c.text }}>Copy Markdown</Text>
            </Pressable>
          </View>
          {canonical ? <Text style={[s.small, { color: c.muted, marginTop: 8 }]} numberOfLines={1}>Canonical: {canonical}</Text> : null}
        </View>
      ) : null}

      <Pressable onPress={remove} style={{ marginTop: 32, alignSelf: 'center' }} accessibilityRole="button">
        <Text style={{ color: c.danger }}>Delete from this phone</Text>
      </Pressable>
    </ScrollView>
  );
}
