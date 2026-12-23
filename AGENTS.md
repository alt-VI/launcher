# alt-VI Launcher — AGENTS.md

This is the main Tauri-based launcher UI for the alt-VI project. It bundles VODKA (game compatibility
layer) and VI:MP (multiplayer mod) into a single desktop application for launching and managing
alt:VI / VI:MP / SixM multiplayer sessions.

## Repository Layout

| Path | Purpose |
|------|---------|
| `src/` | TypeScript/Vite frontend source (pages, components, stores, utils) |
| `src-tauri/` | Tauri/Rust backend (commands, IPC, game launching, server browser) |
| `src/pages/` | Page components: Play, Settings, Servers, Mods, Saves, Logs, First-Run, etc. |
| `src/components/` | Reusable UI components |
| `src/stores/` | State stores (VimpStore, SettingsStore, NotificationStore, etc.) |
| `src/utils/` | DOM helpers, Tauri IPC wrappers |
| `dist/` | Vite build output (gitignored) |
| `target/` | Rust build output (gitignored) |
| `node_modules/` | npm dependencies (gitignored) |
| `runtime/` | Embedded runtime ZIP (alt-vi-runtime.zip, built separately) |
| `vimp/` | VI:MP sub-repo (gitignored, contains vimp-core C++ client + Rust server) |
| `vodka/` | VODKA sub-repo (gitignored, game compatibility layer) |
| `sixm/` | SixM sub-repo (gitignored) |
| `build-out-windows/` | Windows portable ZIP output (gitignored) |
| `release-out/` | Release artifacts (gitignored) |

## Key Technologies

- **Frontend:** Vite + TypeScript + vanilla JS (no framework), CSS
- **Backend:** Tauri 2 + Rust
- **Build:** `pnpm install` then `pnpm run build` (runs `tsc --noEmit && vite build`)
- **IPC:** Tauri `invoke` commands from frontend to Rust backend

## Build Commands

```bash
# Install dependencies
pnpm install --frozen-lockfile --prefer-offline

# Build frontend + TypeScript check
pnpm run build

# Output: dist/index.html + dist/assets/main-*.js
```

## Common Tauri Commands (src-tauri/src/main.rs)

| Command | Purpose |
|---------|---------|
| `get_masterlist` | Fetch server list from masterlist |
| `join_masterlist_server` | Join a server from the masterlist |
| `launch_multiplayer` | Launch the game with VI:MP/SixM |
| `connect_vimp_server` | Connect to a VI:MP server directly |
| `get_settings` / `save_settings` | Read/write launcher settings |
| `select_game_directory` | Pick the game install path |
| `add_server` / `remove_server` | Manage custom servers |

## Agent Responsibilities (Launcher Frontend)

- Page system: Play, Settings, Servers, Mods, Saves, Logs, First-Run
- VI:MP-specific pages: Server Browser, Resource Manager, Script Editor, Voice Settings
- SixM-specific pages: Account Management, Profile Selection, Freeroam Settings
- Theme system using VI:MP brand assets
- Settings UI merging VODKA graphics + SixM account/game settings
- Performance overlay (F9) with frame metrics
- Localization (i18n) support
- Accessibility (WCAG AA)

## Related Repos

- `../vodka-src/` — VODKA game compatibility layer (has its own AGENTS.md)
- `../vimp/vimp-core/` — VI:MP client + server (has its own AGENTS.md)
- `../sixm-src/` — SixM multiplayer
- `../altvi-server-src/` — alt:VI server (has its own AGENTS.md)

## Git

- Branch: `develop` (work here), PRs target `develop`
- Remote: `origin` = `github.com/alt-VI/launcher`
- Working tree should be clean before starting work

## Tags & Releases

All git tags and GitHub release drafts must be created from the **alt:VI organization** (`alt-VI`) or the **alt:VI Bot**, not from a personal account. Commits retain the original author's identity (for example `justmat3j + Nemotron` or `<git user> + <model name>`).

**Before creating a tag or release:**

1. Verify `gh` is authenticated with org-level access to `alt-VI` (or use the alt:VI Bot token).
2. Create the tag locally with the org identity:
   ```bash
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin vX.Y.Z
   ```
3. Create the GitHub release as a **draft** from the org context, not published.
4. Never use `gh release create` with a personal account for tags/releases on `alt-VI` repos.

If org-level `gh` auth is not available, pause and ask for credentials before tagging or releasing.
