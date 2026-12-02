import type { Post } from '@/lib/markdown';
import { PublishError, hashnodePublications, publishToBlog, publishToDevto, publishToHashnode, publishToMedium } from '@/lib/publishers';

const post: Post = {
  id: 'p1',
  title: 'Offline-first sync',
  body: 'Saving **₦** offline. More text.',
  tags: ['react-native', 'mobile'],
  createdAt: 0,
  updatedAt: 0,
  published: {},
};

type Call = { url: string; init: RequestInit };
function fakeFetch(responses: { status: number; body: unknown }[]) {
  const calls: Call[] = [];
  const f = jest.fn(async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    const r = responses.shift() ?? { status: 500, body: {} };
    return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => JSON.stringify(r.body) } as Response;
  });
  return { f: f as unknown as typeof fetch, calls };
}
const body = (c: Call) => JSON.parse(c.init.body as string);
const headers = (c: Call) => c.init.headers as Record<string, string>;

const blogCfg = { token: 'gh-token', owner: 'tejHacks', repo: 'blog', branch: 'main', dir: 'content/posts', siteUrl: 'https://tejhacks.github.io/blog/' };

describe('publishToBlog', () => {
  it('creates content/posts/<slug>.md and returns the post URL', async () => {
    const { f, calls } = fakeFetch([{ status: 404, body: { message: 'Not Found' } }, { status: 201, body: { content: {} } }]);
    const r = await publishToBlog(post, blogCfg, f, new Date('2026-12-02T08:00:00Z'));

    expect(r).toEqual({ url: 'https://tejhacks.github.io/blog/posts/offline-first-sync/', remoteId: 'offline-first-sync' });
    expect(calls[1].url).toBe('https://api.github.com/repos/tejHacks/blog/contents/content/posts/offline-first-sync.md');
    expect(calls[1].init.method).toBe('PUT');
    expect(headers(calls[1]).Authorization).toBe('Bearer gh-token');
    const sent = Buffer.from(body(calls[1]).content, 'base64').toString('utf8');
    expect(sent).toContain('title: "Offline-first sync"');
    expect(sent).toContain('date: 2026-12-02');
    expect(sent).toContain('₦');
    expect(body(calls[1]).sha).toBeUndefined();
  });

  it('updates with the existing sha and keeps the original date', async () => {
    const { f, calls } = fakeFetch([{ status: 200, body: { sha: 'abc123' } }, { status: 200, body: {} }]);
    const published = { ...post, published: { blog: { url: 'u', remoteId: 'offline-first-sync', at: Date.parse('2026-11-01T00:00:00Z') } } };
    await publishToBlog(published, blogCfg, f, new Date('2026-12-02T08:00:00Z'));
    expect(body(calls[1]).sha).toBe('abc123');
    expect(Buffer.from(body(calls[1]).content, 'base64').toString('utf8')).toContain('date: 2026-11-01');
  });

  it('turns a 401 into a clear error that points to Settings', async () => {
    const { f } = fakeFetch([{ status: 401, body: { message: 'Bad credentials' } }]);
    await expect(publishToBlog(post, blogCfg, f)).rejects.toThrow(/401.*Bad credentials.*Settings/);
  });
});

describe('publishToDevto', () => {
  it('sends api-key, cleaned tags and the canonical URL', async () => {
    const { f, calls } = fakeFetch([{ status: 201, body: { id: 42, url: 'https://dev.to/teju/offline-first-sync-1a2b' } }]);
    const r = await publishToDevto(post, 'devto-key', { canonicalUrl: 'https://blog/x/', draft: true }, f);

    expect(r).toEqual({ url: 'https://dev.to/teju/offline-first-sync-1a2b', remoteId: '42' });
    expect(calls[0].url).toBe('https://dev.to/api/articles');
    expect(headers(calls[0])['api-key']).toBe('devto-key');
    expect(body(calls[0]).article).toMatchObject({
      title: 'Offline-first sync',
      body_markdown: post.body,
      published: false,
      tags: ['reactnative', 'mobile'],
      canonical_url: 'https://blog/x/',
    });
  });
});

describe('Hashnode', () => {
  it('publishes with publication id, tags and originalArticleURL', async () => {
    const { f, calls } = fakeFetch([{ status: 200, body: { data: { publishPost: { post: { id: 'h1', url: 'https://teju.hashnode.dev/offline' } } } } }]);
    const r = await publishToHashnode(post, { token: 'hn', publicationId: 'pub1' }, { canonicalUrl: 'https://blog/x/' }, f);

    expect(r.url).toBe('https://teju.hashnode.dev/offline');
    expect(calls[0].url).toBe('https://gql.hashnode.com');
    expect(headers(calls[0]).Authorization).toBe('hn');
    expect(body(calls[0]).variables.input).toMatchObject({
      title: 'Offline-first sync',
      contentMarkdown: post.body,
      publicationId: 'pub1',
      originalArticleURL: 'https://blog/x/',
      tags: [{ slug: 'react-native', name: 'react native' }, { slug: 'mobile', name: 'mobile' }],
    });
  });

  it('treats GraphQL errors (sent with HTTP 200) as failures', async () => {
    const { f } = fakeFetch([{ status: 200, body: { errors: [{ message: 'Invalid publication' }] } }]);
    await expect(publishToHashnode(post, { token: 'hn', publicationId: 'x' }, {}, f)).rejects.toThrow('Invalid publication');
  });

  it('lists publications', async () => {
    const { f } = fakeFetch([{ status: 200, body: { data: { me: { publications: { edges: [{ node: { id: 'p', title: 'Teju', url: 'u' } }] } } } } }]);
    expect(await hashnodePublications('hn', f)).toEqual([{ id: 'p', title: 'Teju', url: 'u' }]);
  });
});

describe('publishToMedium', () => {
  it('looks up the user, then posts markdown with the canonical URL', async () => {
    const { f, calls } = fakeFetch([
      { status: 200, body: { data: { id: 'u1' } } },
      { status: 201, body: { data: { id: 'm1', url: 'https://medium.com/@me/offline-1' } } },
    ]);
    const r = await publishToMedium(post, 'md', { canonicalUrl: 'https://blog/x/' }, f);
    expect(r.url).toBe('https://medium.com/@me/offline-1');
    expect(calls[1].url).toBe('https://api.medium.com/v1/users/u1/posts');
    expect(body(calls[1])).toMatchObject({ contentFormat: 'markdown', publishStatus: 'public', canonicalUrl: 'https://blog/x/' });
  });
});

describe('network failures', () => {
  it('reports an offline phone without crashing', async () => {
    const f = jest.fn(async () => { throw new TypeError('Network request failed'); }) as unknown as typeof fetch;
    const err = await publishToDevto(post, 'k', {}, f).catch((e) => e);
    expect(err).toBeInstanceOf(PublishError);
    expect(err.status).toBe(0);
  });

  it('never sends one platform token to another platform', async () => {
    const { f, calls } = fakeFetch([{ status: 201, body: { id: 1, url: 'u' } }]);
    await publishToDevto(post, 'devto-key', {}, f);
    expect(JSON.stringify(calls)).not.toContain('gh-token');
    expect(calls.every((c) => c.url.startsWith('https://dev.to/'))).toBe(true);
  });
});
