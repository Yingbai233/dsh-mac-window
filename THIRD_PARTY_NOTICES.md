# Third-party notices

`dsh-mac-window` is distributed under **GNU GPL v3 only** (`GPL-3.0-only`). The full license text is in [LICENSE](./LICENSE). It incorporates SVG artwork from the projects below.

## 1. aw3r1se / macOS-traffic-lights

- Repository: <https://github.com/aw3r1se/macOS-traffic-lights>
- Versions used:
  - **v1.1.0** — classic pre-macOS 26 traffic lights → `assets/macos15/`
  - **v2.0.0** — macOS 26 Tahoe traffic lights → `assets/macos26/`
- License: **MIT** (Copyright (c) 2026 Bogdan Koch). Full text preserved at [`vendor/aw3r1se-LICENSE.txt`](./vendor/aw3r1se-LICENSE.txt).
- What was used: `close`, `minimize`, `maximize` icons in `default`, `hover` and `active` states, plus `unfocused.svg`. The source directory layout and file names are preserved under `assets/macos15/` and `assets/macos26/`.
- Modifications: none to the SVG file contents. The browser build inlines them as `data:image/svg+xml;base64,...` URLs.

## 2. elblasy33 / macOS-GoldenGate-KDE

- Repository: <https://github.com/elblasy33/macOS-GoldenGate-KDE>
- Path: `aurorae/MacGoldenGate-Dark/` (`close.svg`, `minimize.svg`, `maximize.svg`)
- License: **GNU GPL v3** (the upstream `LICENSE` is preserved at [`vendor/golden-gate/LICENSE`](./vendor/golden-gate/LICENSE); the full GPL v3 text is in the repository-level [`LICENSE`](./LICENSE)).
- What was used: macOS 27 / Aqua Glass traffic-light artwork → `assets/macos27/`.
- Modifications: each upstream SVG is a 64×32 Aurora sprite sheet containing multiple 16×16 state cells. The cells were extracted into standalone `16×16` SVGs while keeping the original `<defs>` gradients/filters. Mapping used:

| Upstream group | Output file suffix |
| --- | --- |
| `active-center` | `-normal.svg` |
| `hover-center` | `-hover.svg` |
| `pressed-center` | `-active.svg` |
| `inactive-center` | `-unfocused.svg` |
| `hover-inactive-center` | `-unfocused-hover.svg` |

The untouched upstream SVG files are kept in `vendor/golden-gate/` as `aurorae-MacGoldenGate-Dark-{close,minimize,maximize}.svg`.

## 3. Runtime dependencies

The plugin does not bundle a native binary or a runtime package. At runtime it imports:

- **Koffi** — already shipped inside the installed DeepSeek Harness application (`app.asar.unpacked/node_modules/koffi`) to call `user32.dll`; it is not copied into this repository.
- **React** — already provided by the DSH renderer module loader.
- Node.js built-in modules only in the host half and build tools.

## 4. Names and trademarks

Apple, macOS, Aqua and related names are trademarks of Apple Inc. This is an independent community plugin; it is not affiliated with, sponsored by, or endorsed by Apple Inc. or DeepSeek. The icons come from the community repositories listed above, not from Apple system binaries.
