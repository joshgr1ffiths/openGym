# Combined app: openGym + openNutrition, no server

One static website, added to the iPhone home screen as one app:

| Path | App | Where the data lives |
|---|---|---|
| `/` | openNutrition, its "phone only" build: the server runs inside the browser (a Web Worker with PGlite) | IndexedDB on the phone |
| `/gym/` | openGym, the normal web build in guest mode | localStorage on the phone |

`nutrition/` is openNutrition brought in with `git subtree` (squashed), so its updates can still be pulled:

```bash
git subtree pull --prefix=nutrition https://github.com/DuarteSantos8/openNutrition main --squash
```

## Build

```bash
bash combined/build.sh            # writes combined/site/
```

Needs Node 22. The output is about 14,000 files (Cloudflare Pages allows 20,000 on the free plan).

## Cloudflare Pages settings

| Setting | Value |
|---|---|
| Build command | `bash combined/build.sh` |
| Build output directory | `combined/site` |
| Environment variable | `NODE_VERSION` = `22` |

`_redirects` and `_headers` here are copied into the site by the build.
