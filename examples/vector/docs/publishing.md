---
title: Publishing
order: 4
---

# Publishing

One command builds the site, checks it and uploads it to your server.

## Before the first time

Set your address in `.env.production`. The sitemap needs it:

```bash
VITE_SITE_URL=https://your-site.com
```

Then tell LodeStar where the site goes. This asks for your server and folder, and tests the connection:

```bash
npm run publish:setup
```

## Publish

See what would change on the server, without changing it:

```bash
npm run publish -- --dry-run
```

When it looks right:

```bash
npm run publish
```

It stops if you have uncommitted work, and asks before uploading if a launch check fails.

> The upload removes files on the server that aren’t in the build. Anything you want kept goes in `exclude` in `publish.config.js`.

## The launch check

It runs at the end of every build, and any time you ask:

```bash
npm run launch-check
```

It looks for the things that are easy to miss:

- a site address that’s missing or still says example.com
- production set to `noindex`
- placeholder images, sample posts and sample contact details
- pages with no description
- images with no alt text
- links that go nowhere
- a contact form with nowhere to send
- text without enough contrast
