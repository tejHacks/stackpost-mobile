# Stackpost

Write once, post everywhere. A personal publishing app: draft posts in Markdown on your phone, publish them to your own blog, and cross-post to **dev.to**, **Hashnode** and **Medium**, with every copy pointing back to your blog as the original.

<p>
  <img src="docs/screenshots/02-posts.png" width="230" alt="Posts with publish status" />
</p>

## How it works

```
Write (offline, on the phone)
   │
   ├─► Blog      GitHub API commits content/posts/<slug>.md → GitHub Pages rebuilds the site
   ├─► dev.to    POST /api/articles            (canonical_url = blog post)
   ├─► Hashnode  GraphQL publishPost           (originalArticleURL = blog post)
   └─► Medium    API if you still have a token, otherwise "Import a story" with the blog link
```

- **Blog first.** Its URL becomes the canonical link, so search engines credit your blog, not the copies.
- **Drafts are local.** Writing works with no connection; publishing is a deliberate step.
- **Re-publishing the blog updates the post** (same slug, original date kept). Other platforms are published once.
- **Optional drafts mode** sends dev.to and Medium posts as drafts for a final check.

## Tokens

Set them in **Accounts**. They're stored in the iOS Keychain / Android Keystore (`expo-secure-store`, device-only, excluded from backups) and each is sent only to its own service.

| Service | Where to get it | Scope |
|---|---|---|
| GitHub (blog) | Settings → Developer settings → Fine-grained tokens | Only the blog repo, **Contents: Read and write** |
| dev.to | Settings → Extensions → API keys | Your account |
| Hashnode | Settings → Developer → Personal access token | Your account; pick the publication in the app |
| Medium | No new tokens since Medium closed its API to new integrations | Use Import instead |

## Develop

```bash
npm install
npx expo start            # Expo Go / dev build
npm test                  # 25 tests: slugs, tags, base64, every API request shape, storage, token handling
npm run typecheck
```

The publisher functions take `fetch` as a parameter, so the tests assert the exact URL, headers and body sent to each platform without touching the network.

## License

MIT
