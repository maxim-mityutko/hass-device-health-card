# Contributing to Device Health Card

## Development environment

Use Node.js 22.16 or later and npm. No Python environment is required.

```bash
npm ci
npx playwright install chromium firefox webkit
```

On Linux, use `npx playwright install --with-deps chromium firefox webkit` if system browser libraries are missing. `CHROMIUM_PATH` optionally selects an existing Chromium executable for local testing.

## Build and quality checks

```bash
npm run typecheck
npm run lint
npm run format:check
npm run build
npm run validate:repository
npm test
```

Use `npm run format` to format source and documentation, and `npm run lint:fix` for supported lint fixes. Review all fixes. Application correctness lint rules are errors; selected style and type-aware rules start as warnings. Type checking uses TypeScript 7; esbuild produces the self-contained JavaScript in `dist/`. All development dependencies are pinned by the npm lockfile. Do not edit the generated bundle manually. No external runtime dependencies are shipped.

## Tests

| Command                    | Purpose                                                                    |
| -------------------------- | -------------------------------------------------------------------------- |
| `npm run test:unit`        | Direct-import Node.js TypeScript unit tests                                |
| `npm run test:browser`     | Browser regression tests; use `-- --project=chromium` to select one engine |
| `npm run test:performance` | Chromium-only synthetic performance and lifecycle benchmarks               |
| `npm run test:coverage`    | Combined unit/browser Istanbul coverage mapped to TypeScript               |
| `npm run coverage:check`   | Check the latest report against committed coverage thresholds              |

`tests/playwright/` contains browser and performance scenarios. `tests/unit/` contains pure logic tests. The seven original browser smoke suites are retained in TypeScript as Chromium-only tests. The other functional tests run across Chromium, Firefox, and WebKit. All browser tests use the compiled card with simulated Home Assistant state and registry data. Live Home Assistant and HACS validation are separate manual steps.

### Coverage

Coverage uses a separate instrumented bundle under `.artifacts/`, never the HACS distribution. By default, unit tests and Chromium regressions contribute to coverage. The per-module JavaScript counters are mapped to original TypeScript locations using source maps. Non-executable types-only modules are excluded. Compiler transformations can affect statement and branch counts. Reports include text, HTML, JSON and LCOV, and are not committed.

`tests/coverage-thresholds.json` defines the enforced minimums and aspirational targets. Set or raise the minimums intentionally after reviewing the measurements; do not lower them to make a regression pass. To explicitly record the current measurements as a baseline, run `npm run coverage:baseline` after a successful coverage run and review the diff before committing it.

### Performance

Benchmarks run without coverage instrumentation. Set `DHC_PERF_DIR=.artifacts/performance` to save results. Compare equivalent workloads on the same host/browser; wall-clock measurements are informational. Deterministic tests check work avoided, cache invalidation and DOM preservation.

## Architecture

- `src/config.ts`, `src/types.ts`, `src/constants.ts`: configuration, defaults and contracts.
- `src/core/`: matching, diagnostics, filtering, sorting and incremental update plans.
- `src/services/`: device registry projection and cached read-only integration metadata.
- `src/rendering/` and `src/editor/`: native DOM controls, cell rendering and styles.
- `src/device-health-card.ts` and `src/device-health-card-editor.ts`: component orchestration.
- `src/index.ts`: custom-element registration.
- `dist/device-health-card.js`: the only runtime artifact, committed for HACS and manual installation.

Keep configuration backwards-compatible. Changes to matching, diagnostics and caches need regression tests. Preserve safe DOM construction and the read-only Home Assistant API boundary. Do not introduce external network requests or service calls without an explicit design decision.

## Releases

1. Run the tests and verify the card manually in Home Assistant.
2. Use `npm version <version> --no-git-tag-version`, rebuild, and commit `package.json`, `package-lock.json` and the generated `dist/` file.
3. Merge only when CI is green. Push a matching version tag `v<version>` from the intended commit on `main`.
4. The release workflow reruns the reusable test workflow, validates version consistency and creates the release artifact. Review the draft, attach/verify the expected assets and publish it as a pre-release for HACS testing or as a stable release when ready.
5. Keep release notes in GitHub Releases rather than the README.

Reports and browser artifacts are generated on demand and uploaded by GitHub Actions. Do not commit generated reports, dependencies or caches.
