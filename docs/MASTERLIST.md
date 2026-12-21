# alt:VI Masterlist — Maintenance Guide

This is the same guide as `masterlist/README.md` in the launcher repository.
The `alt-VI/masterlist` GitHub repository should contain these three files at
its root:

```
alt-VI/masterlist/
├── servers.json    # the live list
├── schema.json     # JSON Schema for validation
└── README.md       # maintenance guide
```

## URL the launcher reads

```
https://masterlist.altvi.dpdns.org/servers
```

The URL is compiled into `alt-vi-launcher.exe` (`DEFAULT_MASTERLIST_URL` in
`launcher-src/src-tauri/src/mp/masterlist.rs`). The server browser is **locked**
to this single source; entries from any other list are
forms, or any other list are not displayed. The launcher's own servers page
only ever lists what this endpoint returns, fetched dynamically at runtime.

There is **no offline fallback**: if the masterlist endpoint is unreachable,
the launcher reports the failure and shows no servers.

For maintainer testing, set `ALT_VI_MASTERLIST_URL` to an `http(s)://` URL or a
`file:///` path.

## Step-by-step: adding a server

1. Clone / open `alt-VI/masterlist`.
2. Edit `servers.json`.
3. Append an entry to `servers`:

   ```json
   {
     "id": "my-server-01",
     "name": "My alt:VI Server",
     "host": "play.myserver.example",
     "port": 7788,
     "description": "Public freeroam EU",
     "gamemode": "freeroam",
     "map": "Vice City",
     "maxPlayers": 48,
     "passworded": false,
     "region": "EU",
     "tags": ["community", "freeroam"],
     "featured": false
   }
   ```

   Rules:
   - `id` is unique and never reused (letters, digits, `.`, `_`, `-`).
   - `host` is a hostname or IP **only** — no `http://`, no `:port`.
   - `port` is a separate integer (`7788` for the default dedicated server).
   - `name` is the label shown in the browser.

4. Bump `"updated"` to the current UTC timestamp.
5. Validate:

   ```bash
   pip install check-jsonschema
   check-jsonschema --schemafile schema.json servers.json
   ```

6. Commit and push to `main`:

   ```bash
   git add servers.json
   git commit -m "masterlist: add My alt:VI Server"
   git push origin main
   ```

7. Within ~1 minute the raw URL serves the new file. In the launcher, open
   **Servers** and click **Refresh** (or restart the launcher).

## What happens when a player clicks Join

1. The launcher takes the selected masterlist entry's `host` and `port`.
2. It deploys the bundled alt:VI connection mod (`vimp.asi`, `ViceHook.dll`,
   `xinput1_4.dll`, alt:VI NUI theme) into the bundled VODKA directory and
   writes `mods/vimp.ini` with `server=<host>:<port>`.
3. It starts `vodka.exe run <game>/game_scarlett_master.exe --execute` with
   `VIMP_SERVER=<host>:<port>` and the player's name/character.
4. The mod auto-connects to that endpoint — no address typing by the player.

## Current default content

`servers.json` starts with one entry:

```json
{
  "id": "alt-vi-local",
  "name": "alt:VI Local Server",
  "host": "127.0.0.1",
  "port": 7788,
  "description": "Default local alt:VI dedicated server (localhost:7788).",
  "gamemode": "freeroam",
  "map": "Vice City",
  "maxPlayers": 32,
  "passworded": false,
  "region": "Local",
  "tags": ["official", "local", "freeroam"],
  "featured": true
}
```

`localhost:7788` is the default address of the alt:VI dedicated server
(`alt-vi-server.exe` on Windows, `alt-vi-server` on Linux).
