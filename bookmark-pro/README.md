# bookmark-pro

Local-first bookmark manager Chrome (MV3) extension, built with [WXT](https://wxt.dev). See [idea.md](./idea.md) and [implementation.md](./implementation.md).

## Install locally

```
npm install
npm run local-install   # build + copy output to local-install/
```

Open `chrome://extensions`, enable Developer mode, **Load unpacked**, pick `local-install/`.
After rebuilding, click **Reload** on the extension's card.

## Scripts

- `npm run dev` – WXT dev mode
- `npm run build` – build to `dist/chrome-mv3`
- `npm test` – unit tests
- `npm run compile` – type-check
