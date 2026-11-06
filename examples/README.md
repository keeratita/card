# Examples

This directory contains integration examples for the `@keeratita/card` package.

## Demo API Keys

Every example shows a **⚙️ API Keys** menu at the bottom of its sidebar. Enter
your Stripe publishable key (`pk_test_…`) and/or Omise public key
(`pkey_test_…`) there to run real tokenization against the vault. Keys are
stored in your browser (`localStorage` under `@keeratita/card-demo-keys`) and
shared by all three examples served from the same origin; empty fields fall
back to built-in mock keys. **Public keys only** — secret-looking keys
(`sk_…` / `skey_…`) are rejected by the menu and by the adapters, and
**Clear** restores the mocks.

## Vanilla JavaScript Example

Located in `./vanilla/`, this is a fully functional demonstration showcasing the iOS 17 glassmorphic credit card visual design, input masking, CVC 3D card flips, dynamic field loading, and asynchronous checkout vaulting callbacks (direct Stripe & Omise integration).

### Running the Example Locally

From the repo root:

1. **Build the Library**:
   Ensure you compile the package outputs in the root folder first:
   ```bash
   npm run build
   ```

2. **Serve & open**:
   ```bash
   npm run demo
   ```
   This serves the repository with `http-server` on port 3000 and opens
   [http://localhost:3000/examples/vanilla/index.html](http://localhost:3000/examples/vanilla/index.html).
   The script uses macOS `open` at the end; on Linux/CI (no `open` command)
   open the URL manually — the server starts either way.

The page uses ES Modules (`<script type="module">`), so it must be served over
HTTP — browsers block module loading from `file://` via CORS. If you prefer a
manual server, any static one works:

```bash
python3 -m http.server 8000    # then browse :8000/examples/vanilla/index.html
npx serve -p 8000
```

See `vanilla/README.md` for the Intro/Inline/Modal hash routes and the
Developer Control Panel.

## React and Angular Examples

The `./react/` and `./angular/` examples are **npm workspaces** of the root
package. Install once from the repo root (`npm install` — no per-example
`npm install`), build the library (`npm run build`), then start either from
the repo root:

```bash
npm run demo:react    # Vite dev server on http://localhost:3001
npm run demo:angular  # Angular dev server on http://localhost:4201
npm run demo:all      # both at once
```

See `react/README.md` and `angular/README.md` for details.

## Shared Shell

All three example apps render an identical dark-glass shell (sidebar,
categorized home card grid, content card) from a single stylesheet,
`shared/example-shell.css` — design tokens, layout, and the Liquid Glass
treatment of the library card preview (`.kg-card-container`). The vanilla page
links it, the React app imports it in `main.jsx`, and the Angular app pulls it
in from `src/styles.scss`. Keep the shells matching by editing that file
instead of copying rules into an example.
