# Distribution Strategy: npm Package vs Single Binary

## Context

`agent-report` is a local-first CLI for developers running coding agents. The target user already has Node.js or Bun installed (they're running coding agents that produce JSON output).

## Option A: npm Global Package

```bash
npm install -g agent-report
# or
bun install -g agent-report
```

### Pros
- **Natural for the ecosystem** — JS/TS developers expect `npm install -g`
- **Automatic cross-platform** — one package works on macOS/Linux/Windows
- **Easy updates** — `npm update -g agent-report`
- **Small download** — only JS code, no bundled runtime (~1-5 MB)
- **MCP integration** — coding agents that support MCP already run in Node/Bun
- **Familiar tooling** — works with npx, npm scripts, package.json devDeps
- **Version management** — semver, lockfiles, dependabot all work

### Cons
- **Requires runtime** — user needs Node.js >= 20 or Bun >= 1.1 installed
- **Slower cold start** — JIT compilation on first run (~200-500ms vs ~50ms for binary)
- **Node/Bun compatibility** — Bun-specific APIs (`Bun.serve`, `Bun.file`) need polyfills for Node

## Option B: Single Compiled Binary

```bash
# Download from GitHub releases
curl -L https://github.com/owner/agent-report/releases/latest/download/agent-report-macos-arm64 -o agent-report
chmod +x agent-report
./agent-report report.json
```

### Pros
- **Zero dependencies** — works on any machine, no runtime needed
- **Fast cold start** — native code, no JIT warmup
- **Single file** — easy to copy, share, version control
- **Good for CI/locked-down** — no package manager needed
- **Works offline** — no registry dependency at install time

### Cons
- **Large binaries** — ~80-100 MB each (Bun runtime embedded)
- **6+ build targets** — macOS (x64, arm64), Linux (x64, arm64), Windows (x64, arm64)
- **No auto-updates** — manual download for each new version
- **Harder discovery** — users need to find GitHub releases
- **Platform-specific downloads** — users must pick the right binary
- **Code signing** — macOS Gatekeeper, Windows SmartScreen warnings without signing

## Comparison Matrix

| Factor | npm Package | Single Binary |
| --- | --- | --- |
| Install command | `npm i -g agent-report` | Download + chmod + mv |
| Download size | ~1-5 MB | ~80-100 MB |
| Runtime required | Node >= 20 or Bun | None |
| Cold start | ~200-500ms | ~50ms |
| Auto-updates | Yes (npm) | No (manual) |
| Cross-platform | Automatic | Per-platform builds |
| CI/locked-down | Needs runtime | Works anywhere |
| Discovery | npm registry | GitHub releases |
| MCP integration | Native | Needs runtime anyway |

## Recommendation: npm as Primary, Binaries as Secondary

**Primary: npm global package**

The target audience (developers using coding agents) already has Node.js or Bun. The npm workflow is the path of least resistance. MCP integration requires a JS runtime anyway.

**Secondary: Compiled binaries on GitHub Releases**

Provide prebuilt binaries for users who:
- Need to run in CI without installing a runtime
- Work on locked-down machines without package managers
- Want faster cold start times

**Implementation**: 
- CI runs tests on every push/PR
- Release workflow (on tag) builds both:
  1. npm package → publish to npm registry via **trusted publishing (OIDC)**
  2. Compiled binaries for 6 platforms → attach to GitHub release

## npm Trusted Publishing (OIDC)

The release workflow uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers) instead of a long-lived `NPM_TOKEN` secret. This is more secure:

- **No secrets to leak** — authentication via GitHub's OIDC identity token
- **Short-lived credentials** — npm exchanges the OIDC token for a token valid only for that publish
- **Provenance attestations** — `--provenance` generates a signed attestation linking the package to the source repo
- **Scoped to repo + workflow** — only the specified GitHub repo and workflow file can publish

### One-time setup on npmjs.com

1. Go to your package settings on [npmjs.com](https://www.npmjs.com)
2. Navigate to **Trusted Publisher** (under package settings)
3. Select **GitHub Actions** as the provider
4. Fill in:
   - **Owner**: `Nils-dev-mertens`
   - **Repository**: `agent-report`
   - **Workflow filename**: `release.yml`
   - **Environment**: (leave empty)
5. Save

### How it works in the workflow

```yaml
permissions:
  id-token: write  # Allows requesting OIDC token from GitHub

steps:
  - uses: actions/setup-node@v4
    with:
      node-version: 24  # npm >= 11.5.1 required for OIDC

  - run: npm publish --access public --provenance
    # npm CLI auto-detects OIDC environment, exchanges token, publishes
```

No `NPM_TOKEN` secret, no `.npmrc` with auth tokens — GitHub's OIDC identity is the credential.

## Decision

Build **both**. The CI/CD pipeline supports both distribution methods from the same codebase. Users choose based on their environment.
