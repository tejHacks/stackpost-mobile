/**
 * Publishing to each platform. Every function takes the credentials it needs
 * and a `fetch` (injected so tests can check the exact requests), and returns
 * where the post ended up. Tokens are only ever sent to their own platform.
 */
import { base64Utf8, devtoTags, hashnodeTags, mediumTags, slugify, summary, toBlogFile, type Post } from './markdown';

type Fetch = typeof fetch;
export type Result = { url: string; remoteId?: string };

export class PublishError extends Error {
  constructor(public platform: string, public status: number, message: string) {
    super(message);
    this.name = 'PublishError';
  }
}

const TIMEOUT_MS = 20_000;

async function call(platform: string, f: Fetch, url: string, init: RequestInit): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await f(url, { ...init, signal: ctrl.signal });
  } catch {
    throw new PublishError(platform, 0, "Couldn't reach the server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!res.ok) {
    const detail = json?.message ?? json?.error ?? json?.errors?.[0]?.message ?? text.slice(0, 160);
    const hint = res.status === 401 || res.status === 403 ? ' Check the token in Settings.' : '';
    throw new PublishError(platform, res.status, `${platform} said ${res.status}: ${detail || 'request failed'}.${hint}`);
  }
  return json;
}

/* ------------------------------------------------------------------ blog */

export type BlogConfig = {
  token: string; // GitHub fine-grained token with Contents: read & write on the blog repo only
  owner: string;
  repo: string;
  branch: string;
  dir: string; // e.g. content/posts
  siteUrl: string; // e.g. https://tejhacks.github.io/blog
};

export const blogPostUrl = (cfg: Pick<BlogConfig, 'siteUrl'>, slug: string) =>
  `${cfg.siteUrl.replace(/\/+$/, '')}/posts/${slug}/`;

/**
 * Creates or updates content/posts/<slug>.md in the blog repo. The push
 * triggers the GitHub Pages workflow, which rebuilds the site.
 */
export async function publishToBlog(post: Post, cfg: BlogConfig, f: Fetch = fetch, now = new Date()): Promise<Result> {
  const slug = post.published.blog?.remoteId ?? slugify(post.title);
  const path = `${cfg.dir.replace(/^\/|\/$/g, '')}/${slug}.md`;
  const api = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/contents/${path}`;
  const headers = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  };

  // Updating an existing file needs its current sha.
  let sha: string | undefined;
  try {
    const existing = await call('GitHub', f, `${api}?ref=${encodeURIComponent(cfg.branch)}`, { headers });
    sha = existing?.sha;
  } catch (e) {
    if (!(e instanceof PublishError) || e.status !== 404) throw e;
  }

  // Keep the original date when updating so the post doesn't jump to the top.
  const date = post.published.blog ? new Date(post.published.blog.at) : now;
  await call('GitHub', f, api, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `${sha ? 'Update' : 'Publish'}: ${post.title}`,
      content: base64Utf8(toBlogFile(post, date)),
      branch: cfg.branch,
      ...(sha ? { sha } : {}),
    }),
  });
  return { url: blogPostUrl(cfg, slug), remoteId: slug };
}

/* ----------------------------------------------------------------- dev.to */

export async function publishToDevto(
  post: Post,
  apiKey: string,
  opts: { canonicalUrl?: string; draft?: boolean } = {},
  f: Fetch = fetch,
): Promise<Result> {
  const json = await call('dev.to', f, 'https://dev.to/api/articles', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/vnd.forem.api-v1+json' },
    body: JSON.stringify({
      article: {
        title: post.title,
        body_markdown: post.body,
        published: !opts.draft,
        tags: devtoTags(post.tags),
        description: summary(post.body),
        ...(opts.canonicalUrl ? { canonical_url: opts.canonicalUrl } : {}),
      },
    }),
  });
  return { url: json.url, remoteId: String(json.id) };
}

/* --------------------------------------------------------------- Hashnode */

const HASHNODE = 'https://gql.hashnode.com';

/** Your publications, so Settings can offer them instead of asking for an id. */
export async function hashnodePublications(token: string, f: Fetch = fetch) {
  const json = await call('Hashnode', f, HASHNODE, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: '{ me { publications(first: 10) { edges { node { id title url } } } } }' }),
  });
  if (json?.errors?.length) throw new PublishError('Hashnode', 200, json.errors[0].message);
  return (json?.data?.me?.publications?.edges ?? []).map((e: any) => e.node as { id: string; title: string; url: string });
}

export async function publishToHashnode(
  post: Post,
  creds: { token: string; publicationId: string },
  opts: { canonicalUrl?: string } = {},
  f: Fetch = fetch,
): Promise<Result> {
  const json = await call('Hashnode', f, HASHNODE, {
    method: 'POST',
    headers: { Authorization: creds.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'mutation Publish($input: PublishPostInput!) { publishPost(input: $input) { post { id url } } }',
      variables: {
        input: {
          title: post.title,
          contentMarkdown: post.body,
          publicationId: creds.publicationId,
          tags: hashnodeTags(post.tags),
          subtitle: summary(post.body, 150),
          ...(opts.canonicalUrl ? { originalArticleURL: opts.canonicalUrl } : {}),
        },
      },
    }),
  });
  // GraphQL reports errors with HTTP 200.
  if (json?.errors?.length) throw new PublishError('Hashnode', 200, `Hashnode said: ${json.errors[0].message}`);
  const p = json?.data?.publishPost?.post;
  if (!p?.url) throw new PublishError('Hashnode', 200, 'Hashnode returned no post.');
  return { url: p.url, remoteId: p.id };
}

/* ----------------------------------------------------------------- Medium */

/**
 * Medium no longer issues new API tokens. If you have an old integration token,
 * this posts through the API. Otherwise use `mediumImportUrl` with the blog link.
 */
export async function publishToMedium(
  post: Post,
  token: string,
  opts: { canonicalUrl?: string; draft?: boolean } = {},
  f: Fetch = fetch,
): Promise<Result> {
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' };
  const me = await call('Medium', f, 'https://api.medium.com/v1/me', { headers });
  const json = await call('Medium', f, `https://api.medium.com/v1/users/${me.data.id}/posts`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: post.title,
      contentFormat: 'markdown',
      content: `# ${post.title}\n\n${post.body}`,
      tags: mediumTags(post.tags),
      publishStatus: opts.draft ? 'draft' : 'public',
      ...(opts.canonicalUrl ? { canonicalUrl: opts.canonicalUrl } : {}),
    }),
  });
  return { url: json.data.url, remoteId: json.data.id };
}

/** Medium's "Import a story" page. Paste the blog link there; Medium sets the canonical link itself. */
export const MEDIUM_IMPORT_URL = 'https://medium.com/p/import';
