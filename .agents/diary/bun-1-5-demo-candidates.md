# Bun 1.5 demo candidates

- **Unrelated bug** — The File Archiver card on the home page (`app/actions/home-page.tsx`) says "Pack and extract archives with Bun.Zip and Bun.Tar." Neither `Bun.Zip` nor `Bun.Tar` exists. The route only packs tar archives through `Bun.Archive`. It does not extract. The zip and extraction commit fixed this.
- **Unrelated bug** — `README.md` lists a "WebSocket Backpressure" demo. No route or WebSocket handler exists in `app/`.
- **Scope tangent** — The `typecheck` script runs `tsc --noEmit`. Bun 1.5 ships `bun check`, a built-in type checker. Switching would also cover `bun lint` and `bun fmt`. These are repository tooling changes, not demo features.
- **Out-of-scope decision** — I left out `Bun.ModuleGraph` (experimental), `Bun.FetchSession`, and `node:crypto.argon2`. They either lack a visible result in a web demo or duplicate an existing Bun-native API (`Bun.password`).

## Implementation

- **Out-of-scope decision** — Archive extraction uploads are capped at 256 KiB. `Bun.Archive.files()` holds every extracted file in memory. It only rejects an archive that expands to more than 1,032 times its size, with a 64 MiB floor. A 200 KB zip of zeros expanded to 200 MB of memory in a local test. The cap bounds one extraction at about 258 MiB. I chose this over parsing the zip central directory myself, because declared sizes can lie and tar.gz has no directory.
- **Scope tangent** — Every upload route calls `request.formData()`, which buffers the whole body before the app checks any size. `Bun.serve` accepts bodies up to its default `maxRequestBodySize` of 128 MB. `server.ts` could set a lower limit for the whole app.
- **Scope tangent** — `engines.bun` in `package.json` still declares `>=1.4.2`. The app now needs Bun 1.5 for `Bun.diff`, zip archives, `Bun.dns.reverse`, and `jpeg({ maxBytes })`. Bumping it changes the deploy artifact, so it should ship with the next deploy. A later commit raised the floor to `>=1.5.0`. That commit has not been deployed.
- **Out-of-scope decision** — I did not use `Promise.allKeyed()` in the DNS lookup. The page renders the results as an ordered list, so a keyed object would only be converted back to an array.
- **Out-of-scope decision** — The DNS resolver card shows the name servers from `Bun.dns.getServers()`. On Prisma Compute this is `127.0.0.1`, a local stub resolver, so the page discloses no network address.
- **Scope tangent** — The global git config (`~/.config/git/config`) sets `user.name` but not `user.email`. I passed the email that earlier commits use through `git -c user.email=…` for each commit, and left the config unchanged.
- **Scope tangent** — `prisma deploy` reports that the Prisma agent skills are out of date (`prisma skills sync`). Not acted on.
