import os
import sys
from pathlib import Path
import pytest
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent / "browser"))
from quality_support import JS, launch, start_coverage, stop_coverage


def pytest_addoption(parser):
    parser.addoption('--engine', choices=['chromium','firefox','webkit'], default='chromium')


@pytest.fixture(scope='session')
def browser(request):
    with sync_playwright() as p:
        b = launch(p, request.config.getoption('--engine'))
        yield b
        b.close()


@pytest.fixture
def page(browser):
    context = browser.new_context(viewport={'width': 1150, 'height': 800})
    page = context.new_page()
    page.set_default_timeout(3000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<style>ha-card{display:block} body{font:14px Arial;--primary-color:#0088aa;--primary-text-color:#222;--secondary-text-color:#777}ha-icon{display:inline-block;width:16px}</style>')
    cov = start_coverage(page)
    page.add_script_tag(path=str(JS))
    yield page
    try:
        stop_coverage(cov)
        assert not errors, errors
    finally:
        context.close()
