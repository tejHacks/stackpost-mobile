import { base64Utf8, devtoTags, hashnodeTags, parseTags, slugify, summary, toBlogFile } from '@/lib/markdown';

describe('slugify', () => {
  it('makes URL-safe slugs', () => {
    expect(slugify("React Native's New Architecture: JSI & Fabric!")).toBe('react-natives-new-architecture-jsi-fabric');
  });
  it('strips Yoruba accents instead of dropping letters', () => {
    expect(slugify('Ẹgbẹ́ Ọlá savings')).toBe('egbe-ola-savings');
  });
  it('never returns an empty slug', () => {
    expect(slugify('!!!')).toBe('post');
  });
});

describe('tags', () => {
  it('parses comma separated input into clean unique tags', () => {
    expect(parseTags(' React Native, #security,security , ')).toEqual(['react-native', 'security']);
  });
  it('dev.to only allows letters and numbers, max 4', () => {
    expect(devtoTags(['react-native', 'security', 'ios', 'android', 'expo'])).toEqual(['reactnative', 'security', 'ios', 'android']);
  });
  it('Hashnode gets slug and name', () => {
    expect(hashnodeTags(['react-native'])).toEqual([{ slug: 'react-native', name: 'react native' }]);
  });
});

describe('summary', () => {
  it('strips markdown and code and trims at a word', () => {
    const md = '## Intro\n\nHere is **bold** and a [link](https://x.y).\n\n```js\nconst secret = 1\n```\n' + 'word '.repeat(60);
    const out = summary(md, 60);
    expect(out).not.toMatch(/[#*[\]`]/);
    expect(out).not.toContain('secret');
    expect(out.endsWith('…')).toBe(true);
    expect(out.length).toBeLessThanOrEqual(61);
  });
});

describe('toBlogFile', () => {
  it('writes front matter the blog can parse, safe for quotes and colons', () => {
    const file = toBlogFile({ title: 'JWTs: "modern" or not?', body: 'Body text here.', tags: ['security'] }, new Date('2026-12-02T10:00:00Z'));
    expect(file).toContain('title: "JWTs: \\"modern\\" or not?"');
    expect(file).toContain('date: 2026-12-02');
    expect(file).toContain('tags: ["security"]');
    expect(file.trim().endsWith('Body text here.')).toBe(true);
  });
});

describe('base64Utf8', () => {
  it('matches Node for ASCII and non-ASCII text', () => {
    for (const text of ['hello', 'a', 'ab', 'Ẹgbẹ́ Ọlá ₦82,000 ✓']) {
      expect(base64Utf8(text)).toBe(Buffer.from(text, 'utf8').toString('base64'));
    }
  });
});
