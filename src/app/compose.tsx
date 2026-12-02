import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { s, usePalette } from '@/components/theme';
import { getPost, savePost } from '@/data/posts';
import { parseTags, wordCount } from '@/lib/markdown';

export default function Compose() {
  const c = usePalette();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? getPost(id) : undefined;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [tags, setTags] = useState(existing?.tags.join(', ') ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const canSave = title.trim().length > 0 && body.trim().length > 0;

  const save = async () => {
    if (!canSave) return;
    const post = await savePost({ id, title: title.trim(), body, tags: parseTags(tags) });
    if (id) router.back();
    else router.replace(`/post/${post.id}`);
  };

  const input = [s.input, { borderColor: c.border, color: c.text, backgroundColor: c.card }];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: id ? 'Edit' : 'Write',
          headerRight: () => (
            <Pressable onPress={save} disabled={!canSave} accessibilityRole="button" hitSlop={10}>
              <Text style={{ color: canSave ? c.accent : c.muted, fontSize: 16, fontWeight: '600' }}>Save</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <TextInput
          placeholder="Title"
          placeholderTextColor={c.muted}
          value={title}
          onChangeText={setTitle}
          style={[input, { fontSize: 20, fontWeight: '700' }]}
          accessibilityLabel="Title"
        />
        <TextInput
          placeholder="Tags, separated by commas (react-native, security)"
          placeholderTextColor={c.muted}
          value={tags}
          onChangeText={setTags}
          autoCapitalize="none"
          style={[input, { marginTop: 10 }]}
          accessibilityLabel="Tags"
        />
        <TextInput
          placeholder={'Write in Markdown…\n\n## Headings, **bold**, `code` and links all work.'}
          placeholderTextColor={c.muted}
          value={body}
          onChangeText={setBody}
          multiline
          textAlignVertical="top"
          style={[input, { marginTop: 10, minHeight: 360, fontSize: 16, lineHeight: 24 }]}
          accessibilityLabel="Post body"
        />
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 8 }]}>
          <Text style={[s.small, { color: c.muted }]}>{wordCount(body)} words · ~{Math.max(1, Math.round(wordCount(body) / 220))} min read</Text>
          <Text style={[s.small, { color: c.muted }]}>Saved on this phone</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
