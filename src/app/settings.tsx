import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { s, usePalette } from '@/components/theme';
import { DEFAULT_SETTINGS, getSecret, loadSettings, mask, saveSettings, setSecret, type SecretKey, type Settings } from '@/lib/credentials';
import { hashnodePublications } from '@/lib/publishers';

const HELP: Record<SecretKey, { title: string; how: string; url: string }> = {
  githubToken: {
    title: 'Your blog (GitHub)',
    how: 'Fine-grained token → only the blog repository → Contents: Read and write.',
    url: 'https://github.com/settings/personal-access-tokens/new',
  },
  devtoKey: { title: 'dev.to', how: 'Settings → Extensions → DEV Community API Keys.', url: 'https://dev.to/settings/extensions' },
  hashnodeToken: { title: 'Hashnode', how: 'Settings → Developer → Generate new token.', url: 'https://hashnode.com/settings/developer' },
  mediumToken: {
    title: 'Medium (optional)',
    how: 'Medium no longer creates new tokens. If you have an old integration token, paste it; otherwise use Import on each post.',
    url: 'https://medium.com/me/settings/security',
  },
};

export default function SettingsScreen() {
  const c = usePalette();
  const [cfg, setCfg] = useState<Settings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState<Record<SecretKey, string | null>>({ githubToken: null, devtoKey: null, hashnodeToken: null, mediumToken: null });
  const [drafts, setDrafts] = useState<Record<SecretKey, string>>({ githubToken: '', devtoKey: '', hashnodeToken: '', mediumToken: '' });
  const [pubs, setPubs] = useState<{ id: string; title: string }[]>([]);

  const refresh = async () => {
    setCfg(await loadSettings());
    const keys = Object.keys(HELP) as SecretKey[];
    const values = await Promise.all(keys.map(getSecret));
    setSaved(Object.fromEntries(keys.map((k, i) => [k, values[i]])) as Record<SecretKey, string | null>);
  };
  useEffect(() => { refresh(); }, []);

  const update = async (patch: Partial<Settings>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    await saveSettings(next);
  };

  const saveToken = async (k: SecretKey) => {
    await setSecret(k, drafts[k]);
    setDrafts((d) => ({ ...d, [k]: '' }));
    await refresh();
  };

  const findPublications = async () => {
    const token = await getSecret('hashnodeToken');
    if (!token) return Alert.alert('Add your Hashnode token first.');
    try {
      const list = await hashnodePublications(token);
      setPubs(list);
      if (list.length === 1) await update({ hashnodePublicationId: list[0].id });
      if (!list.length) Alert.alert('No publications', 'Create a blog on Hashnode first.');
    } catch (e) {
      Alert.alert('Hashnode', e instanceof Error ? e.message : 'Request failed.');
    }
  };

  const input = [s.input, { borderColor: c.border, color: c.text, backgroundColor: c.card }];

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Text style={{ color: c.muted, lineHeight: 20, marginBottom: 16 }}>
        Tokens are stored in this phone&apos;s secure keychain, only sent to their own service, and never backed up.
      </Text>

      {(Object.keys(HELP) as SecretKey[]).map((k) => (
        <View key={k} style={{ backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 }}>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>{HELP[k].title}</Text>
            <Text style={[s.small, { color: saved[k] ? c.ok : c.muted }]}>{saved[k] ? `Connected ${mask(saved[k])}` : 'Not connected'}</Text>
          </View>
          <Text style={[s.small, { color: c.muted, marginTop: 4, lineHeight: 18 }]}>{HELP[k].how}</Text>
          <Pressable onPress={() => WebBrowser.openBrowserAsync(HELP[k].url)} accessibilityRole="link">
            <Text style={[s.small, { color: c.accent, marginTop: 4 }]}>Get a token →</Text>
          </Pressable>
          <View style={[s.row, { marginTop: 10, gap: 8 }]}>
            <TextInput
              value={drafts[k]}
              onChangeText={(v) => setDrafts((d) => ({ ...d, [k]: v }))}
              placeholder={saved[k] ? 'Paste a new token to replace' : 'Paste token'}
              placeholderTextColor={c.muted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              style={[input, { flex: 1 }]}
              accessibilityLabel={`${HELP[k].title} token`}
            />
            <Pressable onPress={() => saveToken(k)} disabled={!drafts[k]} style={[s.button, { backgroundColor: drafts[k] ? c.accent : c.border, paddingVertical: 10 }]}>
              <Text style={{ color: drafts[k] ? c.accentText : c.muted, fontWeight: '600' }}>Save</Text>
            </Pressable>
          </View>
          {saved[k] ? (
            <Pressable onPress={async () => { await setSecret(k, ''); await refresh(); }} style={{ marginTop: 8 }}>
              <Text style={[s.small, { color: c.danger }]}>Remove token</Text>
            </Pressable>
          ) : null}

          {k === 'githubToken' ? (
            <View style={{ marginTop: 12 }}>
              <Text style={[s.small, { color: c.muted }]}>Repository</Text>
              <View style={[s.row, { gap: 8, marginTop: 4 }]}>
                <TextInput value={cfg.owner} onChangeText={(owner) => update({ owner })} autoCapitalize="none" style={[input, { flex: 1 }]} accessibilityLabel="Owner" />
                <TextInput value={cfg.repo} onChangeText={(repo) => update({ repo })} autoCapitalize="none" style={[input, { flex: 1 }]} accessibilityLabel="Repository" />
              </View>
              <Text style={[s.small, { color: c.muted, marginTop: 8 }]}>Site address</Text>
              <TextInput value={cfg.siteUrl} onChangeText={(siteUrl) => update({ siteUrl })} autoCapitalize="none" keyboardType="url" style={[input, { marginTop: 4 }]} accessibilityLabel="Site address" />
            </View>
          ) : null}

          {k === 'hashnodeToken' && saved[k] ? (
            <View style={{ marginTop: 12 }}>
              <Pressable onPress={findPublications}><Text style={{ color: c.accent }}>Choose publication</Text></Pressable>
              {pubs.map((p) => (
                <Pressable key={p.id} onPress={() => update({ hashnodePublicationId: p.id })} style={{ paddingVertical: 6 }}>
                  <Text style={{ color: cfg.hashnodePublicationId === p.id ? c.accent : c.text }}>
                    {cfg.hashnodePublicationId === p.id ? '● ' : '○ '}{p.title}
                  </Text>
                </Pressable>
              ))}
              {cfg.hashnodePublicationId && !pubs.length ? <Text style={[s.small, { color: c.muted, marginTop: 4 }]}>Publication selected</Text> : null}
            </View>
          ) : null}
        </View>
      ))}

      <View style={[s.row, { justifyContent: 'space-between', backgroundColor: c.card, borderColor: c.border, borderWidth: 1, borderRadius: 14, padding: 14 }]}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={{ color: c.text, fontWeight: '600' }}>Post as drafts where possible</Text>
          <Text style={[s.small, { color: c.muted, marginTop: 2 }]}>dev.to and Medium save drafts for you to review. Your blog and Hashnode always publish.</Text>
        </View>
        <Switch value={cfg.draftsWherePossible} onValueChange={(v) => update({ draftsWherePossible: v })} accessibilityLabel="Post as drafts" />
      </View>
    </ScrollView>
  );
}
