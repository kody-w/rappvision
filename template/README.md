# rappvision channel template

This directory is a complete starting point for a public rappvision channel repo.

## How to use it

1. Copy these files into a new public GitHub repo.
2. Add your `.mp4` files and poster images, or host them on your own GitHub Pages site.
3. Edit `channel.json` so every entry is accurate.
4. Publish the repo publicly.
5. Add this repo to rappvision's root `channels.json` and open a PR:

```json
{ "owner": "your-github-name", "repo": "your-rappvision-channel", "ref": "main" }
```

rappvision fetches this file at:

```text
https://raw.githubusercontent.com/<owner>/<repo>/<ref>/channel.json
```

## `channel.json` schema

```json
{
  "schemaVersion": 1,
  "slug": "sample-channel",
  "title": "Sample channel",
  "description": "What this channel publishes.",
  "home": "https://github.com/your-name/your-rappvision-channel",
  "baseUrl": "https://your-name.github.io/your-rappvision-channel/",
  "videos": [
    {
      "id": "sample-video",
      "title": "Sample video",
      "description": "Accurate description.",
      "duration": "0m10s",
      "poster": "poster.jpg",
      "src": "sample.mp4",
      "status": "published"
    }
  ]
}
```

### Fields

- `schemaVersion`: currently `1`.
- `slug`: stable, URL-safe channel ID. Keep it short; changing it breaks old links.
- `title`: human channel name.
- `description`: honest channel summary.
- `home`: optional repo or website URL.
- `baseUrl`: optional base URL used to resolve relative `poster` and `src`. If omitted, rappvision uses the repo's raw GitHub URL.
- `videos`: array of videos.
- `videos[].id`: stable, URL-safe video ID.
- `videos[].title`: video title.
- `videos[].description`: honest video description.
- `videos[].duration`: human duration like `1m17s`; do not guess.
- `videos[].poster`: image URL or a path relative to `baseUrl`.
- `videos[].src`: MP4 URL or a path relative to `baseUrl`. Leave it out for planned videos.
- `videos[].status`: `published` or `planned`.

## Planned videos

Use planned entries only for clearly marked placeholders. They must not include `src`:

```json
{
  "id": "future-video",
  "title": "Future video",
  "description": "Coming later.",
  "status": "planned"
}
```

## What works today

rappvision lists channels, searches videos, filters by channel, renders channel pages, and plays published MP4s with native browser controls. It does not provide uploads, comments, likes, subscriptions, analytics, transcoding, or private hosting.
