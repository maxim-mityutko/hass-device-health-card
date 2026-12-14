# Contributing to Device Health Card

## Prerequisites

- Node.js 22.16 or newer and npm.
- Python 3.12 or newer for the existing Playwright regression tests.
- Chromium for the full regression and performance suite. Firefox/WebKit are optional additional targets.

```bash
npm ci
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
```

On Linux, use `python -m playwright install --with-deps chromium` if browser system dependencies are missing. Set `CHROMIUM_PATH` to use an existing compatible Chromium executable. The full browser suite includes legacy standalone scripts wrapped by pytest; do not run the scripts by importing them.

## Build and tests

```bash
npm run typecheck          # strict application TypeScript, unused-symbol checks
npm run build              # regenerate dist/device-health-card.js
npm run test:unit          # Node test runner; direct TypeScript imports
npm run test:browser       # Chromium regression suite without performance tests
npm run test:performance   # synthetic performance and lifecycle tests
npm test                   # typecheck, build, unit and full browser suites
```

The browser suite uses the compiled distribution, not a mocked implementation. It supplies simulated Home Assistant registries and state objects. Unit tests use Node's native TypeScript type stripping; the strict application type check targets `src/`. Python browser tests are intentionally retained as an independent regression baseline.

TypeScript and esbuild are pinned in `package.json` and `package-lock.json`. `npm run build` first performs strict TypeScript checking, then `scripts/build.mjs` bundles `src/index.ts` and its local imports into a self-contained browser IIFE using esbuild. No intermediate compiler output or custom module loader is needed. The bundle preserves the existing ES2022 target and class-field assignment semantics. Both tools are development dependencies; no external runtime dependencies are shipped with the card. ESLint/Prettier are not configured yet; strict compiler and unused-symbol checks are enforced. Source is formatted and generated distribution must never be edited directly.

## Architecture

- `src/types.ts`, `src/constants.ts`, `src/config.ts`: frontend contracts, configuration defaults and validation.
- `src/core/`: entity matching, diagnostics, filtering, sorting and incremental update plans.
- `src/services/`: device registry projection and cached read-only integration metadata.
- `src/rendering/`: DOM helpers, cell rendering and dashboard styles.
- `src/editor/`: native controls, searchable pickers and editor styles.
- `src/device-health-card.ts`, `src/device-health-card-editor.ts`: component orchestration.
- `src/index.ts`: custom-element registration.
- `tests/unit/`, `tests/browser/`, `tests/legacy/`, `tests/performance/`: tests and independent regressions.
- `dist/device-health-card.js`: the only runtime artifact, committed for HACS and manual installation.

Keep configuration backwards-compatible. Changes to matching, diagnostics, or update caches need targeted regression tests. Preserve text-safe DOM creation and the read-only Home Assistant API boundary. Do not introduce service calls or external network requests without an explicit design decision.

## Coverage and benchmarks

Reports are generated on demand; do not commit them. To collect Chromium V8 coverage and synthetic benchmark data:

```bash
mkdir -p .artifacts
DHC_COVERAGE_DIR=.artifacts/coverage-raw DHC_PERF_DIR=.artifacts/performance \
  python -m pytest -q --junitxml=.artifacts/results.xml
python tests/coverage_report.py .artifacts/coverage-raw --output .artifacts/coverage.json
```

Coverage is V8-reported function and generated-JavaScript source-range coverage, not TypeScript statement or branch coverage. Benchmark times depend on browser, host load, layout and coverage instrumentation; compare builds using sequential runs with the same environment and coverage disabled. The deterministic update tests check work avoided rather than imposing brittle wall-clock limits.

For additional browser checks:

```bash
python -m playwright install firefox webkit
python -m pytest -q --engine=firefox -m 'not performance'
python -m pytest -q --engine=webkit -m 'not performance'
```

The original seven browser scripts are Chromium-specific and skipped in those runs. GitHub Actions runs the additional browser matrix, but live Home Assistant and HACS installation are separate manual validation steps.

## Repository and release

1. Use a GitHub repository named `device-health-card`. Set its description and relevant topics (for example `home-assistant`, `lovelace`, `hacs`), and enable issues before public publication.
2. Keep the repository private while reviewing the generated code. CI still runs, but official HACS validation is skipped for private repositories because HACS does not support them. Local HACS packaging checks still run.
3. Before releasing, run `npm test` and verify the card manually in Home Assistant. Commit the regenerated `dist/device-health-card.js` alongside changes to `src/`.
4. For a new release, use `npm version <version> --no-git-tag-version` to update the package and lockfile, rebuild, and commit. The bundle banner derives its version from `package.json`.
5. Push a tag `v<version>` pointing to that commit. The release workflow checks that the tag matches `package.json`, reruns tests and publishes the compiled JavaScript and the accompanying LICENSE as separate release assets. Use GitHub Releases for release notes, not the README.
6. Once ready, make the repository public to test custom HACS installation. HACS downloads from the repository or a release. Submission to the default HACS store is a separate process.

CI checks that the committed distribution matches a fresh build. Coverage, JUnit XML and benchmark results are uploaded as workflow artifacts, not tracked in Git. Review dependency and workflow updates before merging.
