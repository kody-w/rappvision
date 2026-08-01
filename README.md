# rappvision

rappvision is a pure static, local-first YouTube-style video browser. It has no build step, backend, npm package, framework, database, or video storage.

## Architecture

1. `channels.json` is the only registry in the rappvision site.
2. Each registry entry points at a public GitHub repo: `{ "owner": "...", "repo": "...", "ref": "main" }`.
3. At runtime the browser fetches `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/channel.json`.
4. The app merges every valid channel into the browse, watch, and channel pages.
5. Video bytes stay in channel repos or channel-owned Pages origins. Published videos render with:

```html
<video controls playsinline preload="metadata">
```

GitHub raw and GitHub Pages support range requests, so seeking can work without rappvision proxying anything.

## Files

- `index.html` — browse all videos, search, and filter by channel.
- `watch.html?v=<channelSlug>/<videoId>` — watch one playable video and see more from the same channel.
- `channel.html?c=<slug>` — browse one channel.
- `channels.json` — public channel registry.
- `template/` — copy-pasteable channel repo template.

## Add a channel

1. Copy or fork `template/` into a new public GitHub repo.
2. Add your `.mp4` files and posters to that repo, or publish them on your own GitHub Pages site.
3. Edit `channel.json` with your channel metadata and video entries.
4. Add your repo to this site's `channels.json`:

```json
{
  "owner": "your-github-name",
  "repo": "your-rappvision-channel",
  "ref": "main"
}
```

5. Open a PR against rappvision with that registry entry.

## `channel.json` schema

```json
{
  "schemaVersion": 1,
  "slug": "short-url-safe-channel-id",
  "title": "Human channel name",
  "description": "What this channel publishes.",
  "home": "https://github.com/owner/repo",
  "baseUrl": "https://owner.github.io/repo/",
  "videos": [
    {
      "id": "short-url-safe-video-id",
      "title": "Video title",
      "description": "Accurate description.",
      "duration": "1m17s",
      "poster": "poster.jpg or https://.../poster.jpg",
      "src": "video.mp4 or https://.../video.mp4",
      "status": "published"
    }
  ]
}
```

Fields:

- `schemaVersion` — currently `1`.
- `slug` — stable, URL-safe channel identifier used in `channel.html?c=<slug>`.
- `title` — display name.
- `description` — plain-language channel description.
- `home` — optional link to the channel repo or site.
- `baseUrl` — optional base URL for relative `poster` and `src` values. If omitted, rappvision resolves relative assets against the channel repo's raw GitHub URL.
- `videos` — array of video entries.
- `videos[].id` — stable, URL-safe video identifier.
- `videos[].title` — display title.
- `videos[].description` — honest description.
- `videos[].duration` — human-readable duration. Do not invent it.
- `videos[].poster` — poster image URL or path relative to `baseUrl`.
- `videos[].src` — playable MP4 URL or path relative to `baseUrl`. Omit for planned videos.
- `videos[].status` — `published` for playable entries, `planned` for non-playable placeholders.

## Failure behavior

If a channel repo 404s, has CORS/network trouble, or ships malformed `channel.json`, rappvision skips that channel and shows a small note such as `1 channel unreachable`. The page should not go blank.

## Honesty

rappvision does not show view counts, likes, subscriber counts, recommendations, comments, or any engagement metric it cannot compute locally.
