/** Pure helpers for turning a post into what each platform expects. */

export type Post = {
  id: string;
  title: string;
  body: string; // Markdown
  tags: string[];
  createdAt: number;
  updatedAt: number;
  published: Partial<Record<Platform, Published>>;
};

export type Platform = 'blog' | 'devto' | 'hashnode' | 'medium';
export type Published = { url: string; remoteId?: string; at: number };

export const PLATFORM_LABEL: Record<Platform, string> = { blog: 'Blog', devto: 'dev.to', hashnode: 'Hashnode', medium: 'Medium' };

/** "React Native's New Architecture!" → "react-natives-new-architecture" */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // strip accents: Ẹgbẹ́ → Egbe
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '') || 'post';
}

/** Plain-text summary from Markdown, for descriptions and previews. */
export function summary(markdown: string, max = 155): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/[*_>#|~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).trimEnd() + '…';
}

export function wordCount(markdown: string): number {
  return markdown.split(/\s+/).filter(Boolean).length;
}

/** Comma/space separated input → clean lowercase tags, no duplicates. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  for (const raw of input.split(/[,\n]/)) {
    const t = raw.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');
    if (t) seen.add(t);
  }
  return [...seen];
}

/** dev.to tags: letters and numbers only, at most 4. */
export function devtoTags(tags: string[]): string[] {
  return [...new Set(tags.map((t) => t.replace(/[^a-z0-9]/gi, '').toLowerCase()).filter(Boolean))].slice(0, 4);
}

/** Hashnode tags: slug + display name, at most 5. */
export function hashnodeTags(tags: string[]): { slug: string; name: string }[] {
  return tags.slice(0, 5).map((t) => ({ slug: slugify(t), name: t.replace(/-/g, ' ') }));
}

/** Medium allows up to 5 tags. */
export function mediumTags(tags: string[]): string[] {
  return tags.slice(0, 5).map((t) => t.replace(/-/g, ' '));
}

/**
 * The Markdown file for the static blog: front matter (written as JSON values,
 * which are valid YAML, so quotes and colons in titles are safe) plus the body.
 */
export function toBlogFile(post: Pick<Post, 'title' | 'body' | 'tags'>, date: Date): string {
  const day = date.toISOString().slice(0, 10);
  return [
    '---',
    `title: ${JSON.stringify(post.title)}`,
    `description: ${JSON.stringify(summary(post.body))}`,
    `date: ${day}`,
    `tags: ${JSON.stringify(post.tags)}`,
    '---',
    '',
    post.body.trim(),
    '',
  ].join('\n');
}

/** UTF-8 safe base64 (the GitHub contents API needs it; plain btoa breaks on ₦ or Ẹ). */
export function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    out += chars[(n >> 18) & 63] + chars[(n >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(n >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? chars[n & 63] : '=';
  }
  return out;
}
