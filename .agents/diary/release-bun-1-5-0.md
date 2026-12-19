# Release on Bun 1.5.0

- **Out-of-scope decision** — A plain redeploy reported `updated` and kept serving Bun 1.4.5. This is the same artifact-hash behavior the Bun 1.4.5 release hit. I bumped `@types/bun` to `^1.5.0` to change the artifact. I chose this over a no-op change because it also aligns the types with the new runtime.
- **Unrelated bug** — The `@types/bun` bump showed that the DNS lookup read SRV `target` and CAA `value`, which the runtime never returns. SRV rows rendered as `undefined:<port>` in production. I fixed it on its own commit before the upgrade, because leaving the hand-written types in place would have hidden the bug again.
- **Scope tangent** — bun-types 1.5.0 declares `Bun.dns.resolve(hostname, 'AAAA')`. The AAAA fetcher still uses `lookup` with `family: 6`, based on a comment about Bun 1.4.x. Switching to `resolve` would return name-server answers instead of the system resolver's answers. That behavior change needs its own decision.
- **Scope tangent** — Local Bun is 1.4.5 while production runs 1.5.0. `engines.bun` still declares `>=1.4.2`.
- **Scope tangent** — `bun-demo` still reports host `(none)` on the new deployment. `habanero-demo` reports a new host name, `cv-57fb4f6d8138`, for its new instance. The runtime host name feature has still not reached `bun-demo`.
