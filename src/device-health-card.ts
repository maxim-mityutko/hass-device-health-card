import { DEFAULT_COLUMNS } from './constants.ts';
import { normalize } from './config.ts';
import { deviceInfo } from './services/device-registry.ts';
import { integrationMetadata, usableMetadata } from './services/integration-metadata.ts';
import { makePlan, sameRefs, updatePlan } from './core/update-plan.ts';
import { renderCell } from './rendering/cells.ts';
import { predicates, matchesSearch } from './core/filtering.ts';
import { sortRows } from './core/sorting.ts';
import { el, icon } from './rendering/dom.ts';
import { CSS } from './rendering/styles.ts';
import type {
    MetadataOwner,
    MetadataRequest,
    Filter,
    CardConfig,
    HomeAssistant,
    Sort,
    Row,
    DeviceInfo,
    DevicePlan,
} from './types.ts';
export class DeviceHealthCard extends HTMLElement {
    _confirmedMetadata?: MetadataOwner['_confirmedMetadata'];
    private _query: string;
    private _filter: Filter;
    private _expandedCells: Set<string>;
    private _renderedRows: Map<
        string,
        {
            tr: HTMLTableRowElement;
            row: Row | null;
        }
    >;
    private _headerKey: string | null;
    private _config?: CardConfig;
    private _visibilityConfig?: CardConfig;
    private _hass?: HomeAssistant;
    private _integrationRequest?: MetadataRequest | null;
    private _needsIntegration = false;
    private _sort!: Sort;
    private _registry: unknown[] | null = null;
    private _rows: Row[] = [];
    private _devices: DeviceInfo[] = [];
    private _plans: DevicePlan[] = [];
    private _format?: unknown[];
    private _card: HTMLElement;
    private _header: HTMLDivElement;
    private _heading: HTMLDivElement;
    private _title: HTMLSpanElement;
    private _summary: HTMLDivElement;
    private _controls: HTMLDivElement;
    private _search: HTMLLabelElement;
    private _input: HTMLInputElement;
    private _filters: HTMLDivElement;
    private _filterButtons: Map<Filter, HTMLButtonElement>;
    private _scroll: HTMLDivElement;
    private _table: HTMLTableElement;
    private _thead: HTMLTableSectionElement;
    private _tbody: HTMLTableSectionElement;
    private _message: HTMLDivElement;
    private _metadataNotice: HTMLDivElement;
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        this._query = '';
        this._filter = 'all';
        this._expandedCells = new Set();
        this._renderedRows = new Map();
        this._headerKey = null;
        const style = el('style');
        style.textContent = CSS;
        this._card = el('ha-card');
        this.shadowRoot!.append(style, this._card);
        this._header = el('div', 'header');
        const heading = (this._heading = el('div', 'heading'));
        this._title = el('span');
        heading.append(icon('mdi:heart-pulse'), this._title);
        this._summary = el('div', 'summary');
        this._summary.setAttribute('aria-label', 'Device count');
        this._header.append(heading, this._summary);
        this._controls = el('div', 'controls');
        const search = (this._search = el('label', 'search'));
        this._input = el('input');
        this._input.type = 'search';
        this._input.placeholder = 'Search devices, areas…';
        this._input.setAttribute('aria-label', 'Search devices');
        this._input.addEventListener('input', () => {
            this._query = this._input.value.toLowerCase();
            this._renderTable();
        });
        search.append(icon('mdi:magnify'), this._input);
        this._filters = el('div', 'filters');
        this._filterButtons = new Map();
        for (const [id, label] of [
            ['all', 'All'],
            ['issues', 'Issues'],
            ['critical', 'Critical'],
            ['unknown', 'Unknown'],
        ] as [Filter, string][]) {
            const b = el('button', 'filter', label);
            b.type = 'button';
            b.title = {
                all: 'All selected devices',
                issues: 'At least one warning, critical or unknown sensor finding',
                critical: 'At least one critical threshold or active fault',
                unknown:
                    'At least one unavailable, unknown, ambiguous, invalid or required missing sensor',
            }[id];
            b.addEventListener('click', () => {
                this._filter = id;
                this._renderTable();
            });
            this._filterButtons.set(id, b);
            this._filters.append(b);
        }
        this._controls.append(search, this._filters);
        this._scroll = el('div', 'scroll');
        this._table = el('table');
        this._table.setAttribute('aria-label', 'Device health');
        this._thead = el('thead');
        this._tbody = el('tbody');
        this._table.append(this._thead, this._tbody);
        this._scroll.append(this._table);
        this._message = el('div', 'empty');
        this._metadataNotice = el('div', 'metadata-notice');
        this._metadataNotice.hidden = true;
        this._metadataNotice.setAttribute('role', 'status');
        this._card.append(
            this._header,
            this._controls,
            this._metadataNotice,
            this._scroll,
            this._message,
        );
    }
    static getConfigElement() {
        return document.createElement('device-health-card-editor');
    }
    static getStubConfig() {
        return {
            title: 'Device Health',
            devices: { include: [{ manufacturer: 'Shelly' }] },
            columns: DEFAULT_COLUMNS.map((c) => ({ ...c })),
        };
    }
    setConfig(config: unknown) {
        const previous = this._config;
        this._config = normalize(config);
        this._expandedCells.clear();
        // Hidden filters use the configured default, not a previously selected UI filter.
        if (
            !previous ||
            previous.default_filter !== this._config.default_filter ||
            !this._config.show_filters ||
            !previous.show_filters
        ) {
            this._filter = this._config.default_filter;
        }
        if (!this._config.show_search) {
            this._query = '';
            this._input.value = '';
        }
        this._needsIntegration = [
            ...this._config.devices.include,
            ...this._config.devices.exclude,
        ].some((r) => r.integration !== undefined);
        this._sort = { ...this._config.sort };
        this._registry = null;
        this._rows = [];
        this._renderedRows.clear();
        this._tbody.replaceChildren();
        this._headerKey = null;
        this._update();
    }
    set hass(hass: HomeAssistant) {
        this._hass = hass;
        this._update();
    }
    _loadIntegrations(h: HomeAssistant) {
        const request = integrationMetadata(h);
        if (request !== this._integrationRequest) {
            this._integrationRequest = request;
            if (request && !request.result) {
                request
                    .promise!.then(() => {
                        if (this._integrationRequest === request) {
                            this._registry = null;
                            this._update();
                        }
                    })
                    .catch((error: unknown) => {
                        console.error(
                            'Device Health Card: Failed to update integration metadata',
                            error,
                        );
                    });
            }
        }
        return usableMetadata(this, request);
    }
    getCardSize() {
        return Math.max(3, Math.ceil(((this._rows?.length ?? 0) * 50 + 120) / 50));
    }
    getGridOptions() {
        return { columns: 12, min_columns: 6, rows: 'auto' };
    }
    _update() {
        if (!this._config) {
            return;
        }
        const { title, show_header, show_summary, show_search, show_filters } = this._config;
        if (this._visibilityConfig !== this._config) {
            this._visibilityConfig = this._config;
            this._title.textContent = title;
            this._heading.hidden = !show_header;
            this._summary.hidden = !show_summary;
            this._header.hidden = !show_header && !show_summary;
            this._search.hidden = !show_search;
            this._filters.hidden = !show_filters;
            this._controls.hidden = !show_search && !show_filters;
        }
        const h = this._hass;
        if (!h?.devices || !h?.entities || !h?.states) {
            this._metadataNotice.hidden = true;
            this._registry = null;
            this._scroll.hidden = true;
            this._message.hidden = false;
            this._message.textContent = 'Waiting for Home Assistant device and entity registries…';
            return;
        }
        const metadata = this._loadIntegrations(h);
        const needsIntegration = this._needsIntegration;
        if (needsIntegration && this._integrationRequest && !metadata) {
            this._metadataNotice.hidden = true;
            this._registry = null;
            this._scroll.hidden = true;
            this._message.hidden = false;
            this._message.textContent = 'Loading integration metadata…';
            return;
        }
        if (needsIntegration && metadata?.failed) {
            this._metadataNotice.hidden = true;
            this._registry = null;
            this._scroll.hidden = true;
            this._message.hidden = false;
            this._message.textContent =
                'Integration metadata unavailable. Check Home Assistant permissions or reload the dashboard.';
            return;
        }
        const notice =
            needsIntegration &&
            metadata &&
            !metadata.failed &&
            this._integrationRequest?.result !== metadata;
        if (this._metadataNotice.hidden === Boolean(notice)) {
            this._metadataNotice.hidden = !notice;
        }
        if (notice) {
            const message = this._integrationRequest?.result?.failed
                ? 'Integration refresh failed; using cached integration metadata.'
                : 'Refreshing integration metadata; using cached integration metadata.';
            if (this._metadataNotice.textContent !== message) {
                this._metadataNotice.textContent = message;
            }
        }
        const registry = [
            h.devices,
            h.entities,
            h.areas,
            h.labels,
            metadata,
            h.language,
            h.locale,
            h.localize,
        ];
        const rebuild = !this._registry || !sameRefs(registry, this._registry);
        if (rebuild) {
            this._devices = deviceInfo(h, this._config, metadata);
            this._registry = registry;
            this._plans = this._devices.map((d) => makePlan(d, this._config!.columns, h.states));
        }
        // Formatters can depend on locale and unit preferences even when states are unchanged.
        const format = [h.formatEntityState, h.language, h.locale, h.config?.unit_system];
        const formatChanged = !this._format || !sameRefs(format, this._format);
        this._format = format;
        let changed = rebuild;
        for (const plan of this._plans) {
            if (updatePlan(plan, this._config.columns, h, formatChanged)) {
                changed = true;
            }
        }
        if (!changed) {
            return;
        }
        this._rows = this._plans.map((p) => p.row!);
        this._renderTable();
    }
    _renderTable() {
        if (!this._config || !this._registry) {
            return;
        }
        const rows = this._rows ?? [];
        const summary = `Total: ${rows.length}`;
        if (this._summary.textContent !== summary) {
            this._summary.replaceChildren(el('span', 'pill neutral', summary));
        }
        for (const [key, b] of this._filterButtons) {
            const pressed = String(key === this._filter),
                text = `${key[0].toUpperCase() + key.slice(1)} (${rows.filter(predicates[key]).length})`;
            if (b.getAttribute('aria-pressed') !== pressed) {
                b.setAttribute('aria-pressed', pressed);
            }
            if (b.textContent !== text) {
                b.textContent = text;
            }
        }
        const filtered = rows.filter(
            (r) => predicates[this._filter](r) && matchesSearch(r, this._query),
        );
        const columns = this._config.columns;
        const headers = [{ id: 'device', name: 'Device' }, ...columns];
        const selected = this._sort.by;
        sortRows(filtered, columns, this._sort);
        const headerKey = JSON.stringify(this._sort);
        if (this._headerKey !== headerKey) {
            const hr = el('tr');
            headers.forEach((c) => {
                const th = el('th');
                th.scope = 'col';
                const active = selected === c.id;
                th.setAttribute(
                    'aria-sort',
                    active ? (this._sort.direction === 'asc' ? 'ascending' : 'descending') : 'none',
                );
                const b = el('button', '', c.name);
                b.type = 'button';
                if (active) {
                    b.setAttribute(
                        'aria-label',
                        c.name + (this._sort.direction === 'asc' ? ' ↑' : ' ↓'),
                    );
                    b.append(
                        icon(this._sort.direction === 'asc' ? 'mdi:arrow-up' : 'mdi:arrow-down'),
                    );
                }
                b.addEventListener('click', () => {
                    this._sort = {
                        by: c.id,
                        direction: active && this._sort.direction === 'asc' ? 'desc' : 'asc',
                    };
                    this._renderTable();
                    this._thead.querySelectorAll('button')[headers.indexOf(c)]?.focus();
                });
                th.append(b);
                hr.append(th);
            });
            this._thead.replaceChildren(hr);
            this._headerKey = headerKey;
        }
        // Reconcile visible rows by registry ID; only changed cells are rebuilt.
        // Remove hidden rows from the cache so filtering does not retain detached DOM.
        const visible = new Set(filtered.map((r) => r.id));
        for (const [id, item] of this._renderedRows) {
            if (!visible.has(id)) {
                item.tr.remove();
                this._renderedRows.delete(id);
            }
        }
        let cursor = this._tbody.firstChild;
        for (const r of filtered) {
            let item = this._renderedRows.get(r.id);
            if (!item) {
                const tr = el('tr');
                tr.append(el('td'));
                for (let i = 0; i < columns.length; i++) {
                    tr.append(el('td'));
                }
                item = { tr, row: null };
                this._renderedRows.set(r.id, item);
            }
            const { tr, row: previous } = item;
            if (previous !== r) {
                if (
                    !previous ||
                    previous.name !== r.name ||
                    previous.area !== r.area ||
                    JSON.stringify(previous.integrations) !== JSON.stringify(r.integrations)
                ) {
                    const device = tr.children[0] as HTMLElement,
                        cell = el('div', 'device-cell');
                    const link = el('a', 'device', r.name);
                    link.href = `/config/devices/device/${encodeURIComponent(r.id)}`;
                    cell.append(link);
                    device.title = [
                        r.name,
                        ...r.integrations.map((i) => `${i.name} (${i.domain})`),
                        r.id,
                    ].join(' · ');
                    if (r.area) {
                        const area = el('div', 'area');
                        area.append(icon('mdi:map-marker-outline'), el('span', '', r.area));
                        cell.append(area);
                    }
                    device.replaceChildren(cell);
                }
                r.cells.forEach((c, i) => {
                    if (!previous || previous.name !== r.name || previous.cells[i] !== c) {
                        const td = tr.children[i + 1] as HTMLElement;
                        td.replaceChildren();
                        renderCell(this, this._expandedCells, td, r, columns[i], c);
                    }
                });
                item.row = r;
            }
            if (tr !== cursor) {
                this._tbody.insertBefore(tr, cursor);
            } else {
                cursor = cursor.nextSibling;
            }
        }
        this._scroll.hidden = filtered.length === 0;
        this._message.hidden = filtered.length > 0;
        const message = rows.length
            ? 'No devices match the current search or filter.'
            : 'No devices match devices.include / devices.exclude.';
        if (this._message.textContent !== message) {
            this._message.textContent = message;
        }
    }
}
