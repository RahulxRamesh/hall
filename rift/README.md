# Rift Search

A small Riftbound card search built on the public [Riftcodex API](https://riftcodex.com/docs).
It is a static site with no build step and no dependencies: three files.

- `index.html`: the page, with a Content-Security-Policy `<meta>` tag
- `app.js`: calls `api.riftcodex.com` directly from the browser (the API sends `Access-Control-Allow-Origin: *`)
- `style.css`

## Run locally

Serve the folder over HTTP; a page opened as `file://` handles CSP and fetch differently.

This needs [Node.js](https://nodejs.org) (which includes `npx`) and works the same on macOS, Windows and Linux:

```sh
cd path/to/rift
npx serve .   # http://localhost:3000
```

The first run asks to download the `serve` package; after that it is cached. Use `npx serve . -l 8000` for a different port.

## Deploy

The folder is ready to serve as-is from any static host. Asset paths are relative, so it also works from a subpath.

### GitHub Pages

1. Create a GitHub repository and push this folder's contents to the root of its `main` branch.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, set **Source** to *Deploy from a branch*, the branch to `main` and the folder to `/ (root)`, then save.
3. After a minute the site is live at `https://<username>.github.io/<repo>/`. If the repository is named `<username>.github.io`, the site is served at `https://<username>.github.io/` instead.

The empty `.nojekyll` file tells Pages to serve the files exactly as they are, without running Jekyll. Pages can't set custom response headers, which is why the Content-Security-Policy lives in a `<meta>` tag in `index.html`.

Other hosts such as Netlify Drop or Cloudflare Pages work too: point them at this folder, with no build command.

## API used

| Mode | Call |
|---|---|
| Card text | `GET /cards/search?query=…&page=…&size=24` |
| Name | `GET /cards/name?fuzzy=…&page=…&size=24` |

Responses come back as `{ items, total, page, size, pages }`. Card fields are listed at
https://riftcodex.com/docs/endpoints/cards.

## Safety notes

- API data is inserted with `textContent`, never `innerHTML`, so nothing from the API can run as script.
- The CSP only allows this site's own script and styles, images from the card-art host, and requests to the Riftcodex API.
- Only `https://` image URLs are used.
- Searches are debounced (300 ms), outdated requests are cancelled, and repeat searches are cached for the session.
- Never put an API key in this site: everything here is visible to visitors.
