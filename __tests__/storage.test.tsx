import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { __reset, deletePost, loadPosts, markPublished, savePost } from '@/data/posts';
import { getSecret, mask, setSecret } from '@/lib/credentials';

beforeEach(async () => {
  __reset();
  await AsyncStorage.clear();
});

describe('posts', () => {
  it('saves drafts offline and survives a restart', async () => {
    const p = await savePost({ title: 'Hello', body: 'First post', tags: ['intro'] });
    __reset(); // simulate an app restart
    const loaded = await loadPosts();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toMatchObject({ id: p.id, title: 'Hello', published: {} });
  });

  it('edits in place and records where a post was published', async () => {
    const p = await savePost({ title: 'Draft', body: 'x', tags: [] });
    await savePost({ id: p.id, title: 'Final', body: 'y', tags: ['a'] });
    await markPublished(p.id, 'devto', { url: 'https://dev.to/x', remoteId: '9' });
    const [only] = await loadPosts();
    expect(only.title).toBe('Final');
    expect(only.published.devto?.url).toBe('https://dev.to/x');
  });

  it('deletes', async () => {
    const p = await savePost({ title: 'Gone', body: 'x', tags: [] });
    await deletePost(p.id);
    expect(await loadPosts()).toHaveLength(0);
  });
});

describe('credentials', () => {
  it('stores tokens in secure storage, device-only, not AsyncStorage', async () => {
    await setSecret('devtoKey', '  secret-key-123  ');
    expect(await getSecret('devtoKey')).toBe('secret-key-123');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('stackpost.devtoKey', 'secret-key-123', { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
    expect(JSON.stringify(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()))).not.toContain('secret-key-123');
  });

  it('removes a token when saved empty', async () => {
    await setSecret('githubToken', 'abc');
    await setSecret('githubToken', '');
    expect(await getSecret('githubToken')).toBeNull();
  });

  it('masks tokens for display', () => {
    expect(mask('ghp_1234567890abcd')).toBe('ghp_…abcd');
    expect(mask(null)).toBe('Not set');
  });
});
