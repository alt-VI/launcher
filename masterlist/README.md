# alt-VI Masterlist

This repository is the **only** server list the alt:VI Launcher reads. The
launcher requests:

```
https://raw.githubusercontent.com/alt-VI/masterlist/main/servers.json
```

The server browser displays exactly the entries in `servers.json` — nothing
else, and never the old `masterlist.vimp.app`. Selecting a server and clicking
**Join** launches GTA VI through the bundled VODKA layer with the alt:VI
connection mod active and auto-connects to that server's `host:port`.

The default entry is the local dedicated server at `localhost:7788`.

## Files

| File | Purpose |
|------|---------|
| `servers.json` | The live server list served to every launcher. |
| `schema.json` | JSON Schema (draft 2020-12) for `servers.json`. Validate before pushing. |
| `README.md` | This maintenance guide. |

## Add a server

1. Open `servers.json`.
2. Add an object to the `servers` array (see the format below).
3. Validate the file against `schema.json`.
4. Commit to `main` and push. Raw GitHub content updates within about a minute;
   users see the new server the next time they open or refresh **Servers**.

### Entry format

```json
{
  "id": "miami-freeroam-01",
  "name": "Miami Freeroam #1",
  "host": "play.example.com",
  "port": 7788,
  "description": "Public freeroam server, EU.",
  "gamemode": "freeroam",
  "map": "Vice City",
  "maxPlayers": 64,
  "passworded": false,
  "region": "EU",
  "tags": ["community", "freeroam"],
  "featured": false,
  "version": "0.3.4"
}
```

| Field | Required | Rules |
|-------|----------|-------|
| `id` | yes | Unique, stable, `^[a-zA-Z0-9][a-zA-Z0-9._-]*$`, max 64 chars. Never reuse an id for a different server. |
| `name` | yes | Display name, 1-96 chars. |
| `host` | yes | Hostname or IP **without** `http://` and **without** the port. |
| `port` | yes | Integer 1-65535 (the VI:MP default is `7788`). |
| `description` | no | Shown on the server card, max 280 chars. |
| `gamemode` | no | e.g. `freeroam`. |
| `map` | no | e.g. `Vice City`. |
| `maxPlayers` | no | 1-1024. |
| `passworded` | no | `true` shows a lock icon. |
| `region` | no | Free-form label such as `EU`, `NA`, `Local`. |
| `tags` | no | Up to 12 short strings. |
| `featured` | no | `true` pins the server to the top of the browser. |
| `version` | no | Server version string. |

### Full `servers.json` shape

```json
{
  "schemaVersion": 1,
  "name": "alt-VI Masterlist",
  "updated": "2026-12-18T00:00:00Z",
  "servers": [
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
  ]
}
```

## Remove or edit a server

- **Edit**: change the fields of the existing object in place. Keep its `id`.
- **Remove**: delete the whole object from `servers`. Do not leave `null` or
  empty entries.
- **Retire an address**: remove the object and add a new one with a new `id`.

## What the launcher does with an invalid file

The launcher validates every entry (non-empty `host`, `port` 1-65535, `id` and
`name` present). Invalid entries are skipped. If the file cannot be fetched or
parsed at all, the launcher falls back to the copy embedded in the binary
(`servers.json` with the `localhost:7788` default) and shows an offline notice,
so the launcher always has at least one joinable server.

## Validation commands

Using the `check-jsonschema` CLI (Python):

```bash
pip install check-jsonschema
check-jsonschema --schemafile schema.json servers.json
```

Or with Node.js and `ajv-cli`:

```bash
npx ajv-cli validate -s schema.json -d servers.json --spec=draft2020
```

## Local testing

Point the launcher at a local copy before pushing:

```powershell
$env:ALT_VI_MASTERLIST_URL = "file:///C:/path/to/servers.json"
# or an HTTP server:
$env:ALT_VI_MASTERLIST_URL = "http://127.0.0.1:8080/servers.json"
alt-vi-launcher.exe
```

(`ALT_VI_MASTERLIST_URL` also accepts `http(s)://`, and `file://` paths; it is
meant for maintainers and can be removed for production use.)
