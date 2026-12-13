"""Shared browser launch and optional Chromium precise coverage for test runs."""
import json
import os
import shutil
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / 'dist' / 'device-health-card.js'


def launch(p, engine='chromium'):
    browser_type = getattr(p, engine)
    path = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium') if engine == 'chromium' else None
    kwargs = {'executable_path': path} if path else {}
    if engine == 'chromium':
        kwargs['args'] = ['--no-sandbox']
    return browser_type.launch(**kwargs)


def start_coverage(page):
    if not os.environ.get('DHC_COVERAGE_DIR') or page.context.browser.browser_type.name != 'chromium':
        return None
    cdp = page.context.new_cdp_session(page)
    cdp.send('Profiler.enable')
    cdp.send('Profiler.startPreciseCoverage', {'callCount': True, 'detailed': True})
    return cdp


def stop_coverage(cdp):
    if cdp is None:
        return
    scripts = cdp.send('Profiler.takePreciseCoverage')['result']
    cdp.send('Profiler.stopPreciseCoverage')
    # Playwright's add_script_tag(path=...) appends a sourceURL with the path.
    results = [s for s in scripts if s['url'].endswith('/device-health-card.js')]
    if not results:
        raise AssertionError('Card script not found in coverage results')
    dest = Path(os.environ['DHC_COVERAGE_DIR']); dest.mkdir(parents=True, exist_ok=True)
    (dest / f'{uuid4().hex}.json').write_text(json.dumps(results))
    cdp.detach()
