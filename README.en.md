<div align="center">

<img src="./icon.svg" width="88" height="88" alt="Obsidian Prism DSH Logo" />

# Obsidian Prism DSH

**Full native Cordis replication of `RMvdesi/obsidian-prism` (v1.1) for DeepSeek Harness (DSH)**

Zero CDP · Zero Background Daemon · Zero Host Binary Patching · Zero-Residue Teardown

[**简体中文**](./README.md) · [**Details**](./docs/DETAIL.md) · [**Upstream**](https://github.com/RMvdesi/obsidian-prism) · [**GPL-3.0**](./LICENSE)

</div>

> **Non-Affiliation Disclaimer**
>
> Independent community plugin, not affiliated with or endorsed by DeepSeek, Google LLC, or RMvdesi.

> **Upstream Attribution (`GPL-3.0-only` + `NOTICE`)**
>
> Built upon [Obsidian Prism](https://github.com/RMvdesi/obsidian-prism) by [@RMvdesi](https://github.com/RMvdesi), licensed under [GPL-3.0](https://www.gnu.org/licenses/gpl-3.0.html). Upstream component notices are preserved in `NOTICE` and `THIRD_PARTY_NOTICES.md`.

## Highlights

- **Prism Dock (`Alt+Shift+P`, Ch20)**: Drag-resizable (`380–560px`) right-hand control center with 3 core tabs (*Appearance*, *Workspace*, *System*), 3 hideable module tabs (*Wallpaper*, *Mascot*, *AI*) with **6-second Undo toast**, `/` search, `1–6` tab shortcuts, sanitized JSON export/import, and About/Attribution.
- **Four Optical Themes & Squircle**: *Obsidian*, *Charcoal*, *Crystal*, and *Alabaster* covering 69 dark / 67 light verified DSH `0.3.0-rc.4` `--dsw-*` tokens (light themes preserve inverted dark hovercards/tooltips), cool/warm auto-pairing, `follow-model` dynamic accent, 3 radii + `squircle`, 3-tier optical glass (with docked session panel right-edge convergence), and 4 ambient glow levels.
- **Motion & Stream Choreography**: 4-tier analytical damped-spring physics (`springLinear`), low-overhead GPU smooth typing caret, `CSS.highlights` 5-step stream ink fade-in, and semantic bottom-edge `Conv-Aura`.
- **Model Controls & 512K Physical Context Vial**: Cut-crystal model trigger pill, starfield reasoning effort slider with per-model memory, pure-DOM **2D Periodic Table Model Picker (`Alt+M`, Ch8)**, and **512K shallow-water physics Context Vial (`Ch13`)** (`off` / `coexist` / `replace` with `priority: -1`) featuring breakdown bars and clickable Latest/Avg cache hit rate toggle.
- **Wallpaper Studio (`Ch7`)**: 5 procedural WebGL2 worlds (2D fallback) + local image/video uploads with HTTP `206 Range` streaming and live `convOverlay` scrim control.
- **Home Studio (`Ch12`)**: 2D shallow-water fluid dispersion ripples + horizon aurora (20s idle `0fps` sleep) and 3-tab activity studio (*Overview Heatmap*, *Models*, *14d Trends*).
- **Pixel Companions & 18-Interaction Bond Codex (`Ch10` / `Ch10.5`)**: DeepSeek Blue Whale, Clawd, Dragon, Cat, and mini crabs with 5-layer stacking, winter hat/scarf decor, Lv1–Lv5 bond bars, 18-interaction codex, and feed donut/coffee/pat actions.
- **Workbench, Thought Translator & Session Manager**: Completed code-block folding (`>=40` lines), right-edge turn outline rail (`Alt+↑/↓`), opt-in composer draft guard (`Ch25`), context guard `/compact` pill (`Ch24`), SSRF-hardened thought translator (`Ch5`) with **1-Click Diagnose**, and cold/deferred session manager with SQLite guard.

## Install

```bash
dsh plugin --profile web add github:ketter1024/obsidian-prism-dsh
```

Or build locally:

```bash
git clone https://github.com/ketter1024/obsidian-prism-dsh.git
cd obsidian-prism-dsh
npm install
npm run build
npm run check
npm test
```
