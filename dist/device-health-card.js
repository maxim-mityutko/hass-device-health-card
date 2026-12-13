/* Device Health Card v0.6.0 — generated from TypeScript. Do not edit. */
(() => {
'use strict';
const modules={
"config.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.selector = selector;
exports.displayOptions = displayOptions;
exports.normalize = normalize;
const constants_ts_1 = load("constants.js");
const matching_ts_1 = load("core/matching.js");
function selector(raw, keys, shortcut, path) {
    const obj = typeof raw === 'string' ? { [shortcut]: raw } : raw;
    if (!(0, constants_ts_1.isObject)(obj) || !Object.keys(obj).length || Object.keys(obj).some(k => !keys.includes(k) || !(0, matching_ts_1.patternOK)(obj[k])))
        throw new Error(`${path}: expected a selector with ${keys.join(', ')}`);
    return obj;
}
function displayOptions(config) {
    // Legacy show_controls was a master switch. New explicit options take precedence.
    return {
        show_header: config.show_header !== false,
        show_summary: config.show_summary !== false,
        show_search: (config.show_search ?? config.show_controls) !== false,
        show_filters: (config.show_filters ?? config.show_controls) !== false,
    };
}
function normalize(config) {
    if (!(0, constants_ts_1.isObject)(config))
        throw new Error('Expected card configuration');
    const devices = config.devices;
    if (!(0, constants_ts_1.isObject)(devices) || !Array.isArray(devices.include) || !devices.include.length)
        throw new Error('devices.include must contain at least one device selector');
    if (devices.exclude !== undefined && !Array.isArray(devices.exclude))
        throw new Error('devices.exclude must be a list');
    if (!Array.isArray(config.columns) || !config.columns.length)
        throw new Error('columns must contain at least one column');
    const ids = new Set(['device', 'status']);
    const columns = config.columns.map((c, i) => {
        const path = `columns[${i}]`;
        if (!(0, constants_ts_1.isObject)(c) || typeof c.name !== 'string' || !c.name.trim())
            throw new Error(`${path}.name is required`);
        const id = c.id ?? `column_${i}`;
        if (typeof id !== 'string' || !id || ids.has(id))
            throw new Error(`${path}.id must be unique (device and status are reserved)`);
        ids.add(id);
        const type = (c.type ?? 'value');
        if (!['value', 'number', 'fault'].includes(type))
            throw new Error(`${path}.type must be value, number or fault`);
        const match_mode = (c.match_mode ?? 'single'), multi_layout = (c.multi_layout ?? 'horizontal');
        if (!['single', 'multiple'].includes(match_mode))
            throw new Error(`${path}.match_mode must be single or multiple`);
        if (!['horizontal', 'vertical', 'expandable'].includes(multi_layout))
            throw new Error(`${path}.multi_layout must be horizontal, vertical or expandable`);
        const direct = Object.fromEntries(constants_ts_1.entityKeys.filter(k => k !== 'name' && c[k] !== undefined).map(k => [k, c[k]]));
        if (c.match !== undefined && Object.keys(direct).length)
            throw new Error(`${path}: use match or inline entity selectors, not both`);
        const rules = c.match ?? [direct];
        if (!Array.isArray(rules) || !rules.length)
            throw new Error(`${path}.match must be a non-empty list`);
        const match = rules.map((r, j) => selector(r, constants_ts_1.entityKeys, 'entity', `${path}.match[${j}]`));
        const thresholds = c.thresholds;
        if (thresholds !== undefined && (type !== 'number' || !(0, constants_ts_1.isObject)(thresholds) || !Number.isFinite(thresholds.warning) || !Number.isFinite(thresholds.critical) || thresholds.warning >= thresholds.critical))
            throw new Error(`${path}.thresholds requires number type and warning < critical`);
        if (c.bar !== undefined && (type !== 'number' || !(0, constants_ts_1.isObject)(c.bar) || !Number.isFinite(c.bar.min) || !Number.isFinite(c.bar.max) || c.bar.min >= c.bar.max))
            throw new Error(`${path}.bar requires number type and min < max`);
        if (c.decimals !== undefined && (type !== 'number' || !Number.isInteger(c.decimals) || c.decimals < 0 || c.decimals > 6))
            throw new Error(`${path}.decimals must be 0–6 for number columns`);
        if (c.alert_state !== undefined && (type !== 'fault' || !['on', 'off'].includes(c.alert_state)))
            throw new Error(`${path}.alert_state must be on or off for fault columns (quote YAML values)`);
        return { ...c, id, name: c.name, type, match, match_mode, multi_layout, required: c.required === true, alert_state: c.alert_state ?? 'on' };
    });
    const inputSort = config.sort;
    const sort = inputSort?.by === 'status' ? { ...inputSort, by: 'device' } : inputSort ?? { by: 'device', direction: 'asc' };
    if (!(0, constants_ts_1.isObject)(sort) || !ids.has(sort.by) || !['asc', 'desc'].includes((sort.direction ?? 'asc')))
        throw new Error('sort: use a column id or device, and asc/desc');
    const default_filter = (config.default_filter ?? 'all');
    if (!constants_ts_1.filterOptions.some(([id]) => id === default_filter))
        throw new Error('default_filter must be all, issues, critical or unknown');
    return { ...config, ...displayOptions(config), default_filter, title: (config.title ?? 'Device Health'), columns, sort: { by: sort.by, direction: (sort.direction ?? 'asc') }, devices: {
            include: devices.include.map((r, i) => selector(r, constants_ts_1.deviceKeys, 'name', `devices.include[${i}]`)),
            exclude: (devices.exclude ?? []).map((r, i) => selector(r, constants_ts_1.deviceKeys, 'name', `devices.exclude[${i}]`)),
        } };
}

},
"constants.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.entityKeys = exports.deviceKeys = exports.filterOptions = exports.DEFAULT_COLUMNS = exports.isObject = exports.TAG = void 0;
exports.TAG = 'device-health-card';
const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
exports.isObject = isObject;
exports.DEFAULT_COLUMNS = [
    { name: 'Temperature', entity: 'sensor.*_device_temperature', type: 'number' },
    { name: 'Overheating', entity: 'binary_sensor.*_overheating', type: 'fault' },
    { name: 'Overpowering', entity: 'binary_sensor.*_overpowering', type: 'fault' },
    { name: 'Overvoltage', entity: 'binary_sensor.*_overvoltage', type: 'fault' },
    { name: 'Overcurrent', entity: 'binary_sensor.*_overcurrent', type: 'fault' },
];
exports.filterOptions = [['all', 'None'], ['issues', 'Issues'], ['critical', 'Critical'], ['unknown', 'Unknown']];
exports.deviceKeys = ['id', 'name', 'manufacturer', 'model', 'area', 'label', 'integration'];
exports.entityKeys = ['entity', 'name', 'device_class', 'domain', 'category'];

},
"core/diagnostics.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.evaluate = evaluate;
exports.evaluateCell = evaluateCell;
exports.primaryValue = primaryValue;
const matching_ts_1 = load("core/matching.js");
const unavailable = new Set(['unavailable', 'unknown']);
function evaluate(match, col, hass) {
    if (match.ambiguous)
        return { status: 'unknown', text: 'Ambiguous', title: `Multiple matches: ${match.ambiguous.join(', ')}`, sort: null };
    if (!match.id)
        return { status: col.required ? 'unknown' : 'missing', text: col.required ? 'Missing' : '—', title: col.required ? 'Required entity not found' : 'No matching entity', sort: null };
    const id = match.id, s = hass.states[id];
    if (!s || unavailable.has(s.state))
        return { id, status: 'unknown', text: s?.state === 'unknown' ? 'Unknown' : 'Unavailable', title: id, sort: null };
    if (col.type === 'fault') {
        if (!['on', 'off'].includes(s.state))
            return { id, status: 'unknown', text: 'Invalid state', title: `${id}: ${s.state}`, sort: null };
        const alert = s.state === col.alert_state;
        return { id, status: alert ? 'critical' : 'ok', text: alert ? 'Fault' : 'OK', title: `${id}: ${s.state}`, sort: alert ? 1 : 0 };
    }
    if (col.type === 'number') {
        const n = typeof s.state === 'string' && s.state.trim() !== '' ? Number(s.state) : NaN;
        if (!Number.isFinite(n))
            return { id, status: 'unknown', text: 'Invalid value', title: `${id}: ${s.state}`, sort: null };
        const t = col.thresholds;
        const status = !t ? 'neutral' : n >= t.critical ? 'critical' : n >= t.warning ? 'warning' : 'ok';
        const value = col.decimals === undefined ? String(n) : n.toFixed(col.decimals);
        const text = `${value}${s.attributes?.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''}`;
        const bar = col.bar ? Math.min(100, Math.max(0, 100 * (n - col.bar.min) / (col.bar.max - col.bar.min))) : undefined;
        return { id, status, text, title: id, sort: n, bar };
    }
    return { id, status: 'neutral', text: hass.formatEntityState?.(s) ?? `${s.state}${s.attributes?.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''}`, title: id, sort: s.state };
}
// A column is a collection of independently evaluated readings, even in single mode.
const severity = { critical: 4, warning: 3, unknown: 2, ok: 1, neutral: 1, missing: 0 };
function evaluateCell(entries, col, hass, match = (0, matching_ts_1.resolve)(entries, col, hass.states)) {
    if (!match.entries?.length) {
        const value = evaluate(match, col, hass);
        return { values: [value], sort: value.sort };
    }
    const values = match.entries.map(e => ({ ...evaluate({ id: e.entity_id }, col, hass), label: e.name || e.original_name || hass.states[e.entity_id]?.attributes?.friendly_name || e.entity_id }));
    const counts = new Map();
    for (const v of values)
        counts.set(v.label, (counts.get(v.label) || 0) + 1);
    for (const v of values)
        if (counts.get(v.label) > 1)
            v.label = v.id;
    const valid = values.map(v => v.sort).filter(v => v != null);
    // Numeric/fault columns sort by the maximum valid value; text uses the first valid match.
    const sort = valid.length ? (col.type === 'value' ? valid[0] : valid.reduce((a, b) => Math.max(a, b))) : null;
    return { values, sort };
}
// State-dependent selectors must consider even currently unmatched candidates.
// HA replaces state objects on updates; registry changes invalidate the whole plan.
function primaryValue(values, col) {
    return values.reduce((a, b) => severity[b.status] > severity[a.status] || (severity[b.status] === severity[a.status] && col.type === 'number' && b.sort != null && (a.sort == null || b.sort > a.sort)) ? b : a);
}

},
"core/filtering.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.predicates = void 0;
exports.matchesSearch = matchesSearch;
// Filters describe individual sensor findings, never overall device health.
exports.predicates = { all: () => true, issues: r => r.cells.some(c => c.values.some(v => ['critical', 'warning', 'unknown'].includes(v.status))), critical: r => r.cells.some(c => c.values.some(v => v.status === 'critical')), unknown: r => r.cells.some(c => c.values.some(v => v.status === 'unknown')) };
function matchesSearch(r, query) {
    return !query || [r.name, r.area, r.manufacturer, r.model, ...r.integrations.flatMap(i => [i.domain, i.name]), ...r.cells.flatMap(c => c.values.flatMap(v => [v.id, v.label]))].filter(Boolean).join(' ').toLowerCase().includes(query);
}

},
"core/matching.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.patternOK = exports.matches = exports.glob = exports.globCacheLimit = exports.globCache = void 0;
exports.resolve = resolve;
// Bounded cache: editing a pattern must not retain an unbounded history.
exports.globCache = new Map(), exports.globCacheLimit = 512;
const glob = (value, pattern) => {
    if (value == null)
        return false;
    let regex = exports.globCache.get(pattern);
    if (!regex) {
        regex = new RegExp('^' + [...pattern].map(c => c === '*' ? '.*' : c === '?' ? '.' : c.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join('') + '$', 'i');
        if (exports.globCache.size >= exports.globCacheLimit)
            exports.globCache.delete(exports.globCache.keys().next().value);
        exports.globCache.set(pattern, regex);
    }
    return regex.test(String(value));
};
exports.glob = glob;
const matches = (values, patterns) => values.some(v => (Array.isArray(patterns) ? patterns : [patterns]).some(p => (0, exports.glob)(v, p)));
exports.matches = matches;
const patternOK = (x) => typeof x === 'string' && x.length > 0 || Array.isArray(x) && x.length > 0 && x.every(p => typeof p === 'string' && p.length > 0);
exports.patternOK = patternOK;
function resolve(entries, col, states) {
    const multiple = col.match_mode === 'multiple', collected = new Map();
    for (const rule of col.match) {
        const found = entries.filter(e => {
            const a = states[e.entity_id]?.attributes ?? {};
            const fields = { entity: [e.entity_id], name: [e.name, e.original_name, a.friendly_name], domain: [e.entity_id.split('.')[0]], device_class: [a.device_class ?? e.device_class ?? e.original_device_class], category: [e.entity_category] };
            return Object.entries(rule).every(([k, v]) => (0, exports.matches)(fields[k], v));
        });
        if (multiple) {
            for (const e of found)
                if (!collected.has(e.entity_id))
                    collected.set(e.entity_id, e);
            continue;
        }
        if (found.length === 1)
            return { id: found[0].entity_id };
        if (found.length > 1)
            return { ambiguous: found.map(e => e.entity_id) };
    }
    return multiple ? { entries: [...collected.values()] } : {};
}

},
"core/sorting.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sortRows = sortRows;
// Mutate only the already-filtered array; callers retain the original registry order.
function sortRows(rows, columns, sort) {
    const selected = sort.by;
    const index = columns.findIndex(c => c.id === selected);
    const key = (r) => selected === 'device' ? r.name : r.cells[index]?.sort;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    rows.sort((a, b) => {
        const x = key(a), y = key(b);
        if (x == null || y == null)
            return x == null && y == null ? a.name.localeCompare(b.name) : x == null ? 1 : -1;
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
        return cmp * (sort.direction === 'desc' ? -1 : 1) || a.name.localeCompare(b.name);
    });
}

},
"core/update-plan.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.makePlan = makePlan;
exports.sameRefs = sameRefs;
exports.updatePlan = updatePlan;
const matching_ts_1 = load("core/matching.js");
const diagnostics_ts_1 = load("core/diagnostics.js");
function makePlan(device, columns, states) {
    const dynamic = columns.map(c => c.match.some(r => r.name !== undefined || r.device_class !== undefined));
    const { entries, ...info } = device;
    return { device, info, dynamic, attrs: dynamic.some(Boolean) ? selectorAttributes(entries, states) : null,
        cells: columns.map(c => makeCellPlan(entries, c, states)), row: null };
}
function selectorAttributes(entries, states) {
    return entries.flatMap(e => {
        const a = states[e.entity_id]?.attributes;
        return [a?.friendly_name, a?.device_class];
    });
}
function sameRefs(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
}
function selectorAttributesChanged(entries, states, previous) {
    for (let i = 0; i < entries.length; i++) {
        const a = states[entries[i].entity_id]?.attributes;
        if (a?.friendly_name !== previous[2 * i] || a?.device_class !== previous[2 * i + 1])
            return true;
    }
    return false;
}
function makeCellPlan(entries, col, states) {
    const match = (0, matching_ts_1.resolve)(entries, col, states);
    const ids = match.entries?.map(e => e.entity_id) ?? (match.id ? [match.id] : []);
    return { match, ids, refs: null, value: null };
}
function updatePlan(plan, columns, hass, formatChanged) {
    const states = hass.states;
    let rematch = false;
    if (plan.attrs) {
        rematch = selectorAttributesChanged(plan.device.entries, states, plan.attrs);
        if (rematch)
            plan.attrs = selectorAttributes(plan.device.entries, states);
    }
    let changed = !plan.row;
    for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        let cell = plan.cells[i];
        if (rematch && plan.dynamic[i]) {
            const previous = cell.value;
            cell = plan.cells[i] = makeCellPlan(plan.device.entries, col, states);
            cell.value = previous;
        }
        if (cell.refs && !(formatChanged && col.type === 'value') && cell.ids.every((id, j) => states[id] === cell.refs[j]))
            continue;
        cell.refs = cell.ids.map(id => states[id]);
        const value = (0, diagnostics_ts_1.evaluateCell)(plan.device.entries, col, hass, cell.match);
        // A timestamp-only update may replace a state object without changing its display.
        if (!cell.value || JSON.stringify(cell.value) !== JSON.stringify(value)) {
            cell.value = value;
            changed = true;
        }
    }
    if (changed)
        plan.row = { ...plan.info, cells: plan.cells.map(c => c.value) };
    return changed;
}

},
"device-health-card-editor.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeviceHealthCardEditor = void 0;
const constants_ts_1 = load("constants.js");
const config_ts_1 = load("config.js");
const matching_ts_1 = load("core/matching.js");
const device_registry_ts_1 = load("services/device-registry.js");
const integration_metadata_ts_1 = load("services/integration-metadata.js");
const dom_ts_1 = load("rendering/dom.js");
const controls_ts_1 = load("editor/controls.js");
const picker_ts_1 = load("editor/picker.js");
const styles_ts_1 = load("editor/styles.js");
const clone = (value) => JSON.parse(JSON.stringify(value));
class DeviceHealthCardEditor extends HTMLElement {
    constructor() {
        super();
        this._emitted = null;
        this._coverage = [];
        this._sortSelect = null;
        this.attachShadow({ mode: 'open' });
        const style = (0, dom_ts_1.el)('style');
        style.textContent = styles_ts_1.EDITOR_CSS;
        this._expanded = new Set();
        this._root = (0, dom_ts_1.el)('div', 'editor');
        this.shadowRoot.append(style, this._root);
    }
    setConfig(config) {
        // HA echoes config-changed back into setConfig. Do not lose focus or draft state.
        const signature = JSON.stringify(config);
        if (signature === this._emitted) {
            this._received = signature;
            return;
        }
        if (signature === this._received && this._emitted === null)
            return;
        this._received = signature;
        this._emitted = null;
        this._draft = clone(config);
        this._draft.devices ??= { include: [] };
        this._draft.devices.include ??= [];
        this._draft.columns ??= [];
        delete this._draft.show_status;
        if (this._draft.show_controls !== undefined) {
            const options = (0, config_ts_1.displayOptions)(this._draft);
            this._draft.show_search = options.show_search;
            this._draft.show_filters = options.show_filters;
            delete this._draft.show_controls;
        }
        if (this._draft.sort?.by === 'status')
            this._draft.sort.by = 'device';
        this._render();
    }
    set hass(hass) {
        const registry = [hass?.devices, hass?.entities, hass?.areas, hass?.labels];
        const changed = !this._registry || registry.some((r, i) => r !== this._registry[i]);
        this._hass = hass;
        this._registry = registry;
        const request = (0, integration_metadata_ts_1.integrationMetadata)(hass);
        if (request !== this._integrationRequest) {
            this._integrationRequest = request;
            if (request && !request.result)
                request.promise.then(() => {
                    if (this._integrationRequest === request && this._draft)
                        this._render();
                });
        }
        if (changed && this._draft)
            this._render();
    }
    _panel(key, title, body, cls = '') {
        const details = (0, dom_ts_1.el)('details', `panel ${cls}`);
        details._panelKey = key;
        details.open = this._expanded.has(key);
        details.append((0, dom_ts_1.el)('summary', '', title), body);
        return details;
    }
    _section(_title, hint) {
        const s = (0, dom_ts_1.el)('section');
        if (hint)
            s.append((0, dom_ts_1.el)('p', 'hint', hint));
        return s;
    }
    _deviceChoices() {
        const h = this._hass;
        if (!h?.devices || !h?.entities)
            return [];
        return (0, device_registry_ts_1.deviceInfo)(h, { devices: { include: [{ name: '*' }], exclude: [] } }, (0, integration_metadata_ts_1.usableMetadata)(this, this._integrationRequest))
            .sort((a, b) => a.name.localeCompare(b.name) || a.integrations.map(i => i.domain).join().localeCompare(b.integrations.map(i => i.domain).join()));
    }
    _deviceDetails(d) {
        if (!d)
            return 'Device no longer available';
        return [d.integrations.length ? d.integrations.map(i => i.name + (i.name === i.domain ? '' : ` (${i.domain})`)).join(', ') : 'Integration unknown', d.area, d.model].filter(Boolean).join(' · ');
    }
    _devicePicker(onPick, excluded) {
        return (0, picker_ts_1.picker)('Select an existing device', 'Type a device name or integration…', () => this._deviceChoices().filter(d => !excluded.has(d.id)).map(d => ({ value: d.id, name: d.name, details: this._deviceDetails(d), search: [d.name, this._deviceDetails(d), d.id].join(' ') })), onPick, 'No matching devices.');
    }
    _ruleActions(picker, button) {
        const actions = (0, dom_ts_1.el)('div', 'rule-actions');
        actions.append(picker, (0, dom_ts_1.el)('div', 'or-divider', 'or'), button);
        return actions;
    }
    _change(rebuild = false) {
        if (rebuild)
            this._render();
        else
            this._refresh();
        let config;
        try {
            (0, config_ts_1.normalize)(this._draft);
            config = clone(this._draft);
        }
        catch {
            return;
        }
        const signature = JSON.stringify(config);
        if (signature === (this._emitted ?? this._received))
            return;
        this._emitted = signature;
        this.dispatchEvent(new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }));
    }
    _matchedDevices() {
        const h = this._hass, d = this._draft.devices;
        if (!h?.devices || !h?.entities)
            return null;
        try {
            return (0, device_registry_ts_1.deviceInfo)(h, { devices: { include: d.include.map(r => (0, config_ts_1.selector)(r, constants_ts_1.deviceKeys, 'name', 'Device selector')), exclude: (d.exclude ?? []).map(r => (0, config_ts_1.selector)(r, constants_ts_1.deviceKeys, 'name', 'Device exclusion')) } }, (0, integration_metadata_ts_1.usableMetadata)(this, this._integrationRequest));
        }
        catch {
            return null;
        }
    }
    _sortOptions() {
        return [['device', 'Device'], ...this._draft.columns.map((c, i) => [c.id ?? `column_${i}`, c.name || `Column ${i + 1}`])];
    }
    _refresh() {
        if (!this._error)
            return;
        try {
            (0, config_ts_1.normalize)(this._draft);
            this._error.hidden = true;
        }
        catch (e) {
            this._error.hidden = false;
            this._error.textContent = `${e.message}. Changes are not applied until the configuration is valid.`;
        }
        if (this._sortSelect)
            (0, controls_ts_1.setOptions)(this._sortSelect, this._sortOptions(), this._draft.sort?.by ?? 'device');
        const devices = this._matchedDevices();
        const metadata = (0, integration_metadata_ts_1.usableMetadata)(this, this._integrationRequest);
        this._deviceCount.textContent = this._integrationRequest && !metadata ? 'Loading integration metadata…' : metadata?.failed ? 'Integration metadata unavailable; integration filtering may not work.' : devices === null ? 'Device matching preview unavailable.' : `${devices.length} matching device${devices.length === 1 ? '' : 's'}${devices.length ? ': ' + devices.slice(0, 8).map(d => d.name).join(', ') + (devices.length > 8 ? '…' : '') : ''}`;
        this._coverage.forEach(({ column, node }) => {
            if (devices === null) {
                node.textContent = '';
                return;
            }
            try {
                const rules = this._columnRules(column).map(r => (0, config_ts_1.selector)(r, constants_ts_1.entityKeys, 'entity', 'Entity selector'));
                const results = devices.map(d => (0, matching_ts_1.resolve)(d.entries, { match: rules, match_mode: column.match_mode }, this._hass?.states ?? {}));
                if (column.match_mode === 'multiple') {
                    node.textContent = `${results.filter(r => r.entries.length).length}/${devices.length} devices matched; ${results.reduce((n, r) => n + r.entries.length, 0)} matching entities.`;
                    return;
                }
                node.textContent = `${results.filter(r => r.id).length}/${devices.length} devices matched; ${results.filter(r => r.ambiguous).length} ambiguous.`;
            }
            catch {
                node.textContent = 'Complete the entity selector to preview matches.';
            }
        });
    }
    _sampleOptions(devices) {
        const opts = [];
        if (!devices)
            return opts;
        for (const d of [...devices].sort((a, b) => a.name.localeCompare(b.name))) {
            for (const e of [...d.entries].sort((a, b) => a.entity_id.localeCompare(b.entity_id))) {
                const name = e.original_name || e.name;
                const domain = e.entity_id.split('.')[0];
                const details = [d.name, this._deviceDetails(d), e.entity_id].filter(Boolean).join(' · ');
                const search = [name, details, domain, this._hass?.states?.[e.entity_id]?.attributes?.friendly_name].filter(Boolean).join(' ');
                if (name)
                    opts.push({ value: { name, domain }, name: `${name} (match by name)`, details, search });
                opts.push({ value: { entity: e.entity_id }, name: `${e.entity_id} (exact ID)`, details: [d.name, this._deviceDetails(d), name].filter(Boolean).join(' · '), search });
            }
        }
        return opts;
    }
    _rule(raw, keys, shortcut, update, remove, move) {
        const rule = typeof raw === 'string' ? { [shortcut]: raw } : raw;
        const rows = Object.entries(rule).flatMap(([key, value]) => (Array.isArray(value) ? value : [value]).map(pattern => ({ key, pattern })));
        if (!rows.length)
            rows.push({ key: shortcut, pattern: '' });
        // Preserve the existing selector schema: alternatives of the same key are ORed.
        const commit = (rebuild) => {
            const grouped = new Map();
            for (const { key, pattern } of rows) {
                if (!grouped.has(key))
                    grouped.set(key, []);
                grouped.get(key).push(pattern);
            }
            update(Object.fromEntries([...grouped].map(([key, patterns]) => [key, patterns.length === 1 ? patterns[0] : patterns])), rebuild);
        };
        const box = (0, dom_ts_1.el)('div', 'rule');
        const heading = (0, dom_ts_1.el)('div', 'line');
        heading.append((0, dom_ts_1.el)('span', 'hint grow', 'Same field: OR. Different fields: AND.'));
        if (move) {
            heading.append((0, controls_ts_1.button)('↑', () => move(-1), '', !move.up), (0, controls_ts_1.button)('↓', () => move(1), '', !move.down));
        }
        heading.append((0, controls_ts_1.button)('Remove rule', remove, 'remove'));
        box.append(heading);
        rows.forEach((row, index) => {
            const line = (0, dom_ts_1.el)('div', 'rule-field');
            line.append((0, controls_ts_1.select)('Match field', row.key, keys.map(k => [k, k]), next => {
                row.key = next;
                commit(true);
            }));
            let customPattern;
            if (keys === constants_ts_1.deviceKeys && ['integration', 'area', 'label'].includes(row.key)) {
                const kind = row.key;
                const title = kind[0].toUpperCase() + kind.slice(1);
                const options = kind === 'integration'
                    ? [...new Map(this._deviceChoices().flatMap(d => d.integrations.map(i => [i.domain, i.name]))).entries()]
                    : Object.entries(this._hass?.[kind === 'area' ? 'areas' : 'labels'] ?? {}).map(([id, item]) => [id, item.name || id]);
                options.sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
                // Existing name-based rules remain unchanged until the user selects a new value.
                const exact = options.find(([id]) => id === row.pattern);
                const named = options.filter(([, name]) => name === row.pattern);
                const custom = ':custom:'; // Not a valid HA registry ID or integration domain.
                const selected = exact?.[0] ?? (named.length === 1 ? named[0][0] : (row.pattern ? custom : ''));
                customPattern = (0, controls_ts_1.input)(`Custom ${kind} pattern`, row.pattern, v => {
                    row.pattern = v;
                    commit(false);
                });
                customPattern.hidden = selected !== custom;
                line.append((0, controls_ts_1.select)(title, selected, [['', `Select ${kind}…`], ...options.map(([id, name]) => [id, kind === 'integration' && name !== id ? `${name} (${id})` : name]), [custom, 'Custom pattern…']], v => {
                    if (v === custom) {
                        customPattern.hidden = false;
                        customPattern.querySelector('input').focus();
                        return;
                    }
                    row.pattern = v;
                    commit(true);
                }));
            }
            else
                line.append((0, controls_ts_1.input)('Pattern', row.pattern, v => {
                    row.pattern = v;
                    commit(false);
                }));
            line.append((0, controls_ts_1.button)('Remove field', () => {
                rows.splice(index, 1);
                commit(true);
            }, 'remove', rows.length === 1));
            box.append(line);
            if (customPattern)
                box.append(customPattern);
        });
        box.append((0, controls_ts_1.button)('+ Add match field', () => {
            rows.push({ key: rows.at(-1).key, pattern: '' });
            commit(true);
        }, 'add'));
        return box;
    }
    _deviceRules(section, key) {
        const list = this._draft.devices[key] ?? [];
        const choices = this._deviceChoices();
        list.forEach((rule, index) => {
            if ((0, constants_ts_1.isObject)(rule) && Object.keys(rule).length === 1 && typeof rule.id === 'string' && !/[?*]/.test(rule.id)) {
                const d = choices.find(d => d.id === rule.id);
                const box = (0, dom_ts_1.el)('div', 'rule');
                const line = (0, dom_ts_1.el)('div', 'line');
                const info = (0, dom_ts_1.el)('div', 'grow');
                info.append((0, dom_ts_1.el)('h4', '', d?.name ?? 'Unknown device'), (0, dom_ts_1.el)('p', 'hint', this._deviceDetails(d)));
                info.title = rule.id;
                line.append(info, (0, controls_ts_1.button)('Remove device', () => {
                    list.splice(index, 1);
                    this._change(true);
                }, 'remove'));
                box.append(line);
                section.append(box);
            }
            else
                section.append(this._rule(rule, constants_ts_1.deviceKeys, 'name', (next, rebuild) => {
                    list[index] = next;
                    this._change(rebuild);
                }, () => {
                    list.splice(index, 1);
                    this._change(true);
                }));
        });
        const picker = this._devicePicker(id => {
            this._draft.devices[key] = list;
            list.push({ id });
            this._change(true);
        }, new Set(list.filter(r => (0, constants_ts_1.isObject)(r) && Object.keys(r).length === 1 && typeof r.id === 'string').map(r => r.id)));
        section.append(this._ruleActions(picker, (0, controls_ts_1.button)('+ Add wildcard / rule', () => {
            this._draft.devices[key] = list;
            list.push({ name: '' });
            this._change(true);
        }, 'add')));
    }
    _columnRules(c) {
        return c.match ?? [Object.fromEntries(constants_ts_1.entityKeys.filter(k => k !== 'name' && c[k] !== undefined).map(k => [k, c[k]]))];
    }
    _writeRules(c, rules) {
        for (const k of constants_ts_1.entityKeys)
            if (k !== 'name')
                delete c[k];
        c.match = rules;
    }
    _materializeIds() {
        this._draft.columns.forEach((c, i) => {
            c.id ??= `column_${i}`;
        });
    }
    _column(c, index) {
        const cols = this._draft.columns, box = (0, dom_ts_1.el)('div', 'column-body'), head = (0, dom_ts_1.el)('div', 'line');
        const move = (delta) => {
            this._materializeIds();
            const [item] = cols.splice(index, 1);
            cols.splice(index + delta, 0, item);
            this._change(true);
        };
        head.append((0, controls_ts_1.button)('↑ Move up', () => move(-1), '', index === 0), (0, controls_ts_1.button)('↓ Move down', () => move(1), '', index === cols.length - 1), (0, controls_ts_1.button)('Remove', () => {
            this._materializeIds();
            if (this._draft.sort?.by === c.id)
                this._draft.sort.by = 'device';
            cols.splice(index, 1);
            this._change(true);
        }, 'remove'));
        box.append(head);
        const general = (0, dom_ts_1.el)('div', 'column-fields');
        general.append((0, controls_ts_1.input)('Column name', c.name, v => {
            c.name = v;
            box.parentElement.querySelector('summary').textContent = `Column ${index + 1} · ${v || 'Unnamed'}`;
            this._change();
        }), (0, controls_ts_1.select)('Display type', c.type ?? 'value', [['value', 'Value'], ['number', 'Number'], ['fault', 'Fault / OK']], v => {
            c.type = v;
            if (v !== 'number') {
                delete c.thresholds;
                delete c.bar;
                delete c.decimals;
            }
            if (v !== 'fault')
                delete c.alert_state;
            this._change(true);
        }));
        box.append(general);
        const matching = (0, dom_ts_1.el)('div', 'column-fields');
        matching.append((0, controls_ts_1.select)('Match mode', c.match_mode ?? 'single', [['single', 'Single entity'], ['multiple', 'Multiple entities']], v => {
            c.match_mode = v;
            this._change(true);
        }));
        if (c.match_mode === 'multiple')
            matching.append((0, controls_ts_1.select)('Multiple entity layout', c.multi_layout ?? 'horizontal', [['horizontal', 'Horizontal'], ['vertical', 'Vertical'], ['expandable', 'Expandable']], v => {
                c.multi_layout = v;
                this._change();
            }));
        box.append(matching);
        box.append((0, controls_ts_1.check)('Required sensor (flag if missing)', c.required === true, v => {
            c.required = v;
            this._change();
        }));
        if (c.type === 'fault')
            box.append((0, controls_ts_1.select)('Fault when state is', c.alert_state ?? 'on', [['on', 'On'], ['off', 'Off']], v => {
                c.alert_state = v;
                this._change();
            }));
        if (c.type === 'number') {
            box.append((0, controls_ts_1.input)('Decimal places (blank = HA default)', c.decimals, v => {
                if (v === null)
                    delete c.decimals;
                else
                    c.decimals = v;
                this._change();
            }, 'number'));
            box.append((0, controls_ts_1.check)('Color by warning / critical thresholds', !!c.thresholds, v => {
                if (v)
                    c.thresholds = { warning: null, critical: null };
                else
                    delete c.thresholds;
                this._change(true);
            }));
            if (c.thresholds) {
                const g = (0, dom_ts_1.el)('div', 'grid');
                for (const k of ['warning', 'critical'])
                    g.append((0, controls_ts_1.input)(k === 'warning' ? 'Warning ≥' : 'Critical ≥', c.thresholds[k], v => {
                        c.thresholds[k] = v;
                        this._change();
                    }, 'number'));
                box.append(g, (0, dom_ts_1.el)('p', 'hint', 'Use limits appropriate for the device and reported unit.'));
            }
            box.append((0, controls_ts_1.check)('Show progress bar', !!c.bar, v => {
                if (v)
                    c.bar = { min: 0, max: 100 };
                else
                    delete c.bar;
                this._change(true);
            }));
            if (c.bar) {
                const g = (0, dom_ts_1.el)('div', 'grid');
                for (const k of ['min', 'max'])
                    g.append((0, controls_ts_1.input)(k === 'min' ? 'Bar minimum' : 'Bar maximum', c.bar[k], v => {
                        c.bar[k] = v;
                        this._change();
                    }, 'number'));
                box.append(g);
            }
        }
        box.append((0, dom_ts_1.el)('h4', '', 'Entity matching'), (0, dom_ts_1.el)('p', 'hint', c.match_mode === 'multiple' ? 'All matching rules contribute entities, without duplicates. Each reading is evaluated independently. A required column needs at least one match.' : 'Each rule can match a different sensor type or naming convention. Rules are tried in order for each device; the first matching rule is used. Multiple matches within a rule are ambiguous.'));
        const rules = this._columnRules(c);
        rules.forEach((r, i) => {
            const shift = (delta) => {
                const [item] = rules.splice(i, 1);
                rules.splice(i + delta, 0, item);
                this._writeRules(c, rules);
                this._change(true);
            };
            shift.up = i > 0;
            shift.down = i < rules.length - 1;
            box.append(this._rule(r, constants_ts_1.entityKeys, 'entity', (next, rebuild) => {
                rules[i] = next;
                this._writeRules(c, rules);
                this._change(rebuild);
            }, () => {
                rules.splice(i, 1);
                this._writeRules(c, rules);
                this._change(true);
            }, shift));
        });
        const sample = (0, picker_ts_1.picker)('Add rule from an existing entity', 'Type an entity name, ID or device…', () => this._sampleOptions(this._matchedDevices()), rule => {
            const empty = rules.findIndex(r => (0, constants_ts_1.isObject)(r) && (!Object.keys(r).length || (Object.keys(r).length === 1 && r.entity === '')));
            if (empty !== -1)
                rules[empty] = rule;
            else
                rules.push(rule);
            this._writeRules(c, rules);
            this._change(true);
        }, 'No matching entities on the selected devices.');
        box.append(this._ruleActions(sample, (0, controls_ts_1.button)('+ Add matching rule', () => {
            rules.push({ entity: '' });
            this._writeRules(c, rules);
            this._change(true);
        }, 'add')));
        const coverage = (0, dom_ts_1.el)('p', 'hint');
        this._coverage.push({ column: c, node: coverage });
        box.append(coverage);
        return this._panel(c, `Column ${index + 1} · ${c.name || 'Unnamed'}`, box, 'column');
    }
    _render() {
        const d = this._draft;
        if (!d)
            return;
        for (const panel of this._root.querySelectorAll('details.panel')) {
            if (panel.open)
                this._expanded.add(panel._panelKey);
            else
                this._expanded.delete(panel._panelKey);
        }
        this._coverage = [];
        this._sortSelect = null;
        this._error = (0, dom_ts_1.el)('div', 'error');
        this._error.setAttribute('role', 'alert');
        const general = this._section('General');
        general.append((0, controls_ts_1.input)('Title', d.title ?? 'Device Health', v => {
            d.title = v;
            this._change();
        }));
        const checks = (0, dom_ts_1.el)('div', 'line');
        for (const [key, label] of [['show_header', 'Show header'], ['show_summary', 'Show device count'], ['show_search', 'Show search'], ['show_filters', 'Show filters']])
            checks.append((0, controls_ts_1.check)(label, d[key] !== false, v => {
                d[key] = v;
                this._change();
            }));
        general.append(checks);
        const sort = (0, dom_ts_1.el)('div', 'grid');
        const by = (0, controls_ts_1.select)('Default sort column', d.sort?.by ?? 'device', this._sortOptions(), v => {
            d.sort = { ...d.sort, by: v, direction: d.sort?.direction ?? 'asc' };
            this._change();
        });
        this._sortSelect = by.querySelector('select');
        sort.append(by, (0, controls_ts_1.select)('Sort direction', d.sort?.direction ?? 'asc', [['asc', 'Ascending'], ['desc', 'Descending']], v => {
            d.sort = { ...d.sort, by: d.sort?.by ?? 'device', direction: v };
            this._change();
        }));
        general.append(sort, (0, controls_ts_1.select)('Default filter', d.default_filter ?? 'all', constants_ts_1.filterOptions, v => {
            d.default_filter = v;
            this._change();
        }), (0, dom_ts_1.el)('p', 'hint', 'Applied when the card opens, even if filters are hidden. None shows all selected devices.'));
        const devices = this._section('Devices', 'Include rules are ORed; exclusions override includes. Use * and ? as wildcards, or pick an exact device.');
        const includes = (0, dom_ts_1.el)('section'), excludes = (0, dom_ts_1.el)('section');
        this._deviceRules(includes, 'include');
        this._deviceRules(excludes, 'exclude');
        devices.append(this._panel('include', 'Include devices', includes), this._panel('exclude', 'Exclude devices', excludes));
        this._deviceCount = (0, dom_ts_1.el)('p', 'hint');
        devices.append(this._deviceCount);
        const columns = this._section('Columns', 'Each device has one row. Choose the sensors and display type for each column. Changing type clears options that do not apply.');
        d.columns.forEach((c, i) => columns.append(this._column(c, i)));
        columns.append((0, controls_ts_1.button)('+ Add column', () => {
            this._materializeIds();
            const used = new Set(d.columns.map(c => c.id));
            let n = d.columns.length;
            while (used.has(`column_${n}`))
                n++;
            const column = { id: `column_${n}`, name: 'New column', type: 'value', match: [{ entity: '' }] };
            d.columns.push(column);
            this._expanded.add(column);
            this._change(true);
        }, 'add'));
        this._root.replaceChildren(this._error, this._panel('general', 'General', general), this._panel('devices', 'Devices', devices), this._panel('columns', 'Columns', columns));
        this._refresh();
    }
}
exports.DeviceHealthCardEditor = DeviceHealthCardEditor;

},
"device-health-card.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeviceHealthCard = void 0;
const constants_ts_1 = load("constants.js");
const config_ts_1 = load("config.js");
const device_registry_ts_1 = load("services/device-registry.js");
const integration_metadata_ts_1 = load("services/integration-metadata.js");
const update_plan_ts_1 = load("core/update-plan.js");
const cells_ts_1 = load("rendering/cells.js");
const filtering_ts_1 = load("core/filtering.js");
const sorting_ts_1 = load("core/sorting.js");
const dom_ts_1 = load("rendering/dom.js");
const styles_ts_1 = load("rendering/styles.js");
class DeviceHealthCard extends HTMLElement {
    constructor() {
        super();
        this._needsIntegration = false;
        this._registry = null;
        this._rows = [];
        this._devices = [];
        this._plans = [];
        this.attachShadow({ mode: 'open' });
        this._query = '';
        this._filter = 'all';
        this._expandedCells = new Set();
        this._renderedRows = new Map();
        this._headerKey = null;
        const style = (0, dom_ts_1.el)('style');
        style.textContent = styles_ts_1.CSS;
        this._card = (0, dom_ts_1.el)('ha-card');
        this.shadowRoot.append(style, this._card);
        this._header = (0, dom_ts_1.el)('div', 'header');
        const heading = this._heading = (0, dom_ts_1.el)('div', 'heading');
        this._title = (0, dom_ts_1.el)('span');
        heading.append((0, dom_ts_1.icon)('mdi:heart-pulse'), this._title);
        this._summary = (0, dom_ts_1.el)('div', 'summary');
        this._summary.setAttribute('aria-label', 'Device count');
        this._header.append(heading, this._summary);
        this._controls = (0, dom_ts_1.el)('div', 'controls');
        const search = this._search = (0, dom_ts_1.el)('label', 'search');
        this._input = (0, dom_ts_1.el)('input');
        this._input.type = 'search';
        this._input.placeholder = 'Search devices, areas…';
        this._input.setAttribute('aria-label', 'Search devices');
        this._input.addEventListener('input', () => {
            this._query = this._input.value.toLowerCase();
            this._renderTable();
        });
        search.append((0, dom_ts_1.icon)('mdi:magnify'), this._input);
        this._filters = (0, dom_ts_1.el)('div', 'filters');
        this._filterButtons = new Map();
        for (const [id, label] of [['all', 'All'], ['issues', 'Issues'], ['critical', 'Critical'], ['unknown', 'Unknown']]) {
            const b = (0, dom_ts_1.el)('button', 'filter', label);
            b.type = 'button';
            b.title = { all: 'All selected devices', issues: 'At least one warning, critical or unknown sensor finding', critical: 'At least one critical threshold or active fault', unknown: 'At least one unavailable, unknown, ambiguous, invalid or required missing sensor' }[id];
            b.addEventListener('click', () => {
                this._filter = id;
                this._renderTable();
            });
            this._filterButtons.set(id, b);
            this._filters.append(b);
        }
        this._controls.append(search, this._filters);
        this._scroll = (0, dom_ts_1.el)('div', 'scroll');
        this._table = (0, dom_ts_1.el)('table');
        this._table.setAttribute('aria-label', 'Device health');
        this._thead = (0, dom_ts_1.el)('thead');
        this._tbody = (0, dom_ts_1.el)('tbody');
        this._table.append(this._thead, this._tbody);
        this._scroll.append(this._table);
        this._message = (0, dom_ts_1.el)('div', 'empty');
        this._metadataNotice = (0, dom_ts_1.el)('div', 'metadata-notice');
        this._metadataNotice.hidden = true;
        this._metadataNotice.setAttribute('role', 'status');
        this._card.append(this._header, this._controls, this._metadataNotice, this._scroll, this._message);
    }
    static getConfigElement() {
        return document.createElement('device-health-card-editor');
    }
    static getStubConfig() {
        return { title: 'Device Health', devices: { include: [{ manufacturer: 'Shelly' }] }, columns: constants_ts_1.DEFAULT_COLUMNS.map(c => ({ ...c })) };
    }
    setConfig(config) {
        const previous = this._config;
        this._config = (0, config_ts_1.normalize)(config);
        this._expandedCells.clear();
        // Hidden filters use the configured default, not a previously selected UI filter.
        if (!previous || previous.default_filter !== this._config.default_filter || !this._config.show_filters || !previous.show_filters)
            this._filter = this._config.default_filter;
        if (!this._config.show_search) {
            this._query = '';
            this._input.value = '';
        }
        this._needsIntegration = [...this._config.devices.include, ...this._config.devices.exclude].some(r => r.integration !== undefined);
        this._sort = { ...this._config.sort };
        this._registry = null;
        this._rows = [];
        this._renderedRows.clear();
        this._tbody.replaceChildren();
        this._headerKey = null;
        this._update();
    }
    set hass(hass) {
        this._hass = hass;
        this._update();
    }
    _loadIntegrations(h) {
        const request = (0, integration_metadata_ts_1.integrationMetadata)(h);
        if (request !== this._integrationRequest) {
            this._integrationRequest = request;
            if (request && !request.result)
                request.promise.then(() => {
                    if (this._integrationRequest === request) {
                        this._registry = null;
                        this._update();
                    }
                });
        }
        return (0, integration_metadata_ts_1.usableMetadata)(this, request);
    }
    getCardSize() {
        return Math.max(3, Math.ceil(((this._rows?.length ?? 0) * 50 + 120) / 50));
    }
    getGridOptions() {
        return { columns: 12, min_columns: 6, rows: 'auto' };
    }
    _update() {
        if (!this._config)
            return;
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
            this._message.textContent = 'Integration metadata unavailable. Check Home Assistant permissions or reload the dashboard.';
            return;
        }
        const notice = needsIntegration && metadata && !metadata.failed && this._integrationRequest?.result !== metadata;
        if (this._metadataNotice.hidden === Boolean(notice))
            this._metadataNotice.hidden = !notice;
        if (notice) {
            const message = this._integrationRequest?.result?.failed ? 'Integration refresh failed; using cached integration metadata.' : 'Refreshing integration metadata; using cached integration metadata.';
            if (this._metadataNotice.textContent !== message)
                this._metadataNotice.textContent = message;
        }
        const registry = [h.devices, h.entities, h.areas, h.labels, metadata, h.language, h.locale, h.localize];
        const rebuild = !this._registry || !(0, update_plan_ts_1.sameRefs)(registry, this._registry);
        if (rebuild) {
            this._devices = (0, device_registry_ts_1.deviceInfo)(h, this._config, metadata);
            this._registry = registry;
            this._plans = this._devices.map(d => (0, update_plan_ts_1.makePlan)(d, this._config.columns, h.states));
        }
        // Formatters can depend on locale and unit preferences even when states are unchanged.
        const format = [h.formatEntityState, h.language, h.locale, h.config?.unit_system];
        const formatChanged = !this._format || !(0, update_plan_ts_1.sameRefs)(format, this._format);
        this._format = format;
        let changed = rebuild;
        for (const plan of this._plans)
            if ((0, update_plan_ts_1.updatePlan)(plan, this._config.columns, h, formatChanged))
                changed = true;
        if (!changed)
            return;
        this._rows = this._plans.map(p => p.row);
        this._renderTable();
    }
    _renderTable() {
        if (!this._config || !this._registry)
            return;
        const rows = this._rows ?? [];
        const summary = `Total: ${rows.length}`;
        if (this._summary.textContent !== summary)
            this._summary.replaceChildren((0, dom_ts_1.el)('span', 'pill neutral', summary));
        for (const [key, b] of this._filterButtons) {
            const pressed = String(key === this._filter), text = `${key[0].toUpperCase() + key.slice(1)} (${rows.filter(filtering_ts_1.predicates[key]).length})`;
            if (b.getAttribute('aria-pressed') !== pressed)
                b.setAttribute('aria-pressed', pressed);
            if (b.textContent !== text)
                b.textContent = text;
        }
        const filtered = rows.filter(r => filtering_ts_1.predicates[this._filter](r) && (0, filtering_ts_1.matchesSearch)(r, this._query));
        const columns = this._config.columns;
        const headers = [{ id: 'device', name: 'Device' }, ...columns];
        const selected = this._sort.by;
        (0, sorting_ts_1.sortRows)(filtered, columns, this._sort);
        const headerKey = JSON.stringify(this._sort);
        if (this._headerKey !== headerKey) {
            const hr = (0, dom_ts_1.el)('tr');
            headers.forEach(c => {
                const th = (0, dom_ts_1.el)('th');
                th.scope = 'col';
                const active = selected === c.id;
                th.setAttribute('aria-sort', active ? (this._sort.direction === 'asc' ? 'ascending' : 'descending') : 'none');
                const b = (0, dom_ts_1.el)('button', '', c.name);
                b.type = 'button';
                if (active) {
                    b.setAttribute('aria-label', c.name + (this._sort.direction === 'asc' ? ' ↑' : ' ↓'));
                    b.append((0, dom_ts_1.icon)(this._sort.direction === 'asc' ? 'mdi:arrow-up' : 'mdi:arrow-down'));
                }
                b.addEventListener('click', () => {
                    this._sort = { by: c.id, direction: active && this._sort.direction === 'asc' ? 'desc' : 'asc' };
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
        const visible = new Set(filtered.map(r => r.id));
        for (const [id, item] of this._renderedRows)
            if (!visible.has(id)) {
                item.tr.remove();
                this._renderedRows.delete(id);
            }
        let cursor = this._tbody.firstChild;
        for (const r of filtered) {
            let item = this._renderedRows.get(r.id);
            if (!item) {
                const tr = (0, dom_ts_1.el)('tr');
                tr.append((0, dom_ts_1.el)('td'));
                for (let i = 0; i < columns.length; i++)
                    tr.append((0, dom_ts_1.el)('td'));
                item = { tr, row: null };
                this._renderedRows.set(r.id, item);
            }
            const { tr, row: previous } = item;
            if (previous !== r) {
                if (!previous || previous.name !== r.name || previous.area !== r.area || JSON.stringify(previous.integrations) !== JSON.stringify(r.integrations)) {
                    const device = tr.children[0], cell = (0, dom_ts_1.el)('div', 'device-cell');
                    const link = (0, dom_ts_1.el)('a', 'device', r.name);
                    link.href = `/config/devices/device/${encodeURIComponent(r.id)}`;
                    cell.append(link);
                    device.title = [r.name, ...r.integrations.map(i => `${i.name} (${i.domain})`), r.id].join(' · ');
                    if (r.area) {
                        const area = (0, dom_ts_1.el)('div', 'area');
                        area.append((0, dom_ts_1.icon)('mdi:map-marker-outline'), (0, dom_ts_1.el)('span', '', r.area));
                        cell.append(area);
                    }
                    device.replaceChildren(cell);
                }
                r.cells.forEach((c, i) => {
                    if (!previous || previous.name !== r.name || previous.cells[i] !== c) {
                        const td = tr.children[i + 1];
                        td.replaceChildren();
                        (0, cells_ts_1.renderCell)(this, this._expandedCells, td, r, columns[i], c);
                    }
                });
                item.row = r;
            }
            if (tr !== cursor)
                this._tbody.insertBefore(tr, cursor);
            else
                cursor = cursor.nextSibling;
        }
        this._scroll.hidden = filtered.length === 0;
        this._message.hidden = filtered.length > 0;
        const message = rows.length ? 'No devices match the current search or filter.' : 'No devices match devices.include / devices.exclude.';
        if (this._message.textContent !== message)
            this._message.textContent = message;
    }
}
exports.DeviceHealthCard = DeviceHealthCard;

},
"editor/controls.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.button = button;
exports.field = field;
exports.input = input;
exports.select = select;
exports.setOptions = setOptions;
exports.check = check;
const dom_ts_1 = load("rendering/dom.js");
function button(text, action, cls = '', disabled = false) {
    const b = (0, dom_ts_1.el)('button', cls, text);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', action);
    return b;
}
function field(label, control) {
    const wrap = (0, dom_ts_1.el)('label', 'field');
    wrap.append((0, dom_ts_1.el)('span', '', label), control);
    return wrap;
}
function input(label, value, change, type = 'text') {
    const i = (0, dom_ts_1.el)('input');
    i.type = type;
    i.value = (value ?? '');
    if (type === 'number')
        i.step = 'any';
    i.addEventListener('change', () => type === 'number' ? change(i.value === '' ? null : Number(i.value)) : change(i.value));
    return field(label, i);
}
function select(label, value, options, change) {
    const s = (0, dom_ts_1.el)('select');
    s.setAttribute('aria-label', label);
    setOptions(s, options, value);
    s.addEventListener('change', () => change(s.value));
    return field(label, s);
}
function setOptions(s, options, value) {
    s.replaceChildren(...options.map(([v, name]) => {
        const o = (0, dom_ts_1.el)('option', '', name);
        o.value = v;
        return o;
    }));
    s.value = value ?? '';
}
function check(label, value, change) {
    const l = (0, dom_ts_1.el)('label', 'check');
    const i = (0, dom_ts_1.el)('input');
    i.type = 'checkbox';
    i.checked = !!value;
    i.addEventListener('change', () => change(i.checked));
    l.append(i, (0, dom_ts_1.el)('span', '', label));
    return l;
}

},
"editor/picker.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.picker = picker;
const dom_ts_1 = load("rendering/dom.js");
const controls_ts_1 = load("editor/controls.js");
function picker(labelText, placeholder, choices, onPick, emptyText) {
    const picker = (0, dom_ts_1.el)('div', 'picker'), input = (0, dom_ts_1.el)('input');
    input.type = 'search';
    input.placeholder = placeholder;
    const label = (0, controls_ts_1.field)(labelText, input);
    const popup = (0, dom_ts_1.el)('div', 'picker-popup');
    popup.hidden = true;
    const heading = (0, dom_ts_1.el)('div', 'picker-heading');
    heading.setAttribute('role', 'status');
    const results = (0, dom_ts_1.el)('div', 'picker-results');
    popup.append(heading, results);
    const hide = () => {
        popup.hidden = true;
    };
    const render = () => {
        const q = input.value.trim().toLowerCase();
        results.replaceChildren();
        popup.hidden = false;
        const matches = choices().filter(item => item.search.toLowerCase().includes(q));
        heading.textContent = matches.length > 30 ? `Showing 30 of ${matches.length} matches — type to narrow` : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`;
        for (const item of matches.slice(0, 30)) {
            const resultButton = (0, controls_ts_1.button)('', () => onPick(item.value));
            resultButton.append((0, dom_ts_1.el)('span', 'result-name', item.name));
            if (item.details)
                resultButton.append((0, dom_ts_1.el)('span', 'hint', item.details));
            results.append(resultButton);
        }
        if (!matches.length)
            results.append((0, dom_ts_1.el)('p', 'hint', emptyText));
    };
    input.addEventListener('focus', render);
    input.addEventListener('input', render);
    input.addEventListener('click', () => {
        if (popup.hidden)
            render();
    });
    picker.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            e.preventDefault();
            input.focus();
            hide();
        }
    });
    picker.addEventListener('focusout', e => {
        if (!picker.contains(e.relatedTarget))
            hide();
    });
    picker.append(label, popup);
    return picker;
}

},
"editor/styles.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EDITOR_CSS = void 0;
exports.EDITOR_CSS = `
  :host { display:block; color:var(--primary-text-color); font:inherit; }
  * { box-sizing:border-box; }
  .editor { display:grid; gap:8px; }
  section, .column, .rule { border:1px solid var(--divider-color,#9995); border-radius:9px; padding:8px; display:grid; gap:7px; min-width:0; }
  details.panel { border:1px solid var(--divider-color,#9995); border-radius:9px; min-width:0; }
  details.panel > summary { cursor:pointer; padding:8px; font-size:15px; font-weight:600; overflow-wrap:anywhere; }
  details.panel[open] > summary { border-bottom:1px solid var(--divider-color,#9995); }
  details.panel > section, details.panel > .column-body { border:0; padding:8px; display:grid; gap:7px; min-width:0; }
  .column { padding:0; display:block; }
  .picker { display:grid; gap:5px; min-width:0; }
  .rule-actions { display:grid; gap:6px; min-width:0; }
  .or-divider { display:flex; align-items:center; gap:8px; color:var(--secondary-text-color); font-size:11px; }
  .or-divider::before,.or-divider::after { content:''; flex:1; border-top:1px solid var(--divider-color,#9995); }
  .picker-popup { min-width:0; border:1px solid var(--primary-color,#009ac7); border-radius:8px; padding:6px; background:var(--primary-background-color,#fff); background-image:linear-gradient(var(--card-background-color,#fff),var(--card-background-color,#fff)); box-shadow:0 3px 10px rgba(0,0,0,.24); }
  .picker-popup[hidden] { display:none; }
  .picker-heading { font-size:11px; font-weight:500; color:var(--secondary-text-color); padding:2px 3px 6px; border-bottom:1px solid var(--divider-color,#9995); margin-bottom:5px; }
  .picker-results { display:flex; flex-direction:column; gap:4px; max-height:220px; min-width:0; overflow:auto; }
  .picker-results button { flex:none; width:100%; min-width:0; height:auto; min-height:30px; text-align:left; display:flex; flex-direction:column; align-items:flex-start; gap:2px; padding:5px 8px; line-height:1.35; }
  .picker-results button:hover, .picker-results button:focus-visible { background:var(--secondary-background-color,#8882); border-color:var(--primary-color,#009ac7); }
  .picker-results button > span { min-width:0; max-width:100%; overflow-wrap:anywhere; }
  .picker-results .result-name { font-weight:500; }
  .picker-results .hint { line-height:1.35; }
  .picker-results[hidden] { display:none; }
  .column { background:var(--secondary-background-color,transparent); }
  .rule { padding:6px; background:var(--card-background-color,transparent); }
  h3,h4,p { margin:0; } h3 { font-size:16px; } h4 { font-size:14px; }
  .hint { color:var(--secondary-text-color); font-size:12px; line-height:1.45; }
  .line { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
  .line > .grow { flex:1 1 140px; min-width:0; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); gap:7px; }
  .column-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
  label.field { display:grid; gap:4px; font-size:12px; color:var(--secondary-text-color); min-width:0; }
  label.field[hidden] { display:none; }
  input:not([type=checkbox]), select, textarea { width:100%; min-width:0; color:var(--primary-text-color); background:var(--card-background-color,var(--primary-background-color,#fff)); border:1px solid var(--divider-color,#999); border-radius:6px; padding:6px; font:inherit; font-size:14px; }
  input:not([type=checkbox]), select { height:30px; padding:3px 6px; font-size:13px; line-height:18px; }
  textarea { resize:vertical; min-height:32px; }
  input:focus,select:focus,textarea:focus,button:focus-visible { outline:2px solid var(--primary-color); outline-offset:1px; }
  button { font:inherit; font-size:12px; cursor:pointer; padding:5px 8px; border:1px solid var(--divider-color,#999); color:var(--primary-text-color); background:var(--card-background-color,transparent); border-radius:6px; }
  button { min-height:30px; line-height:18px; }
  button.add { color:var(--primary-color); } button.remove { color:var(--error-color,#c33); } button:disabled { opacity:.45; cursor:default; }
  .check { display:flex; align-items:center; gap:6px; font-size:13px; }
  input[type=checkbox] { accent-color:var(--primary-color); width:17px; height:17px; margin:0; }
  .error { border-left:3px solid var(--error-color,#c33); padding:6px; color:var(--error-color,#c33); font-size:13px; }
  .error[hidden] { display:none; }
  .rule-field { display:grid; grid-template-columns:minmax(85px, .7fr) minmax(100px, 1.3fr) auto; align-items:end; gap:6px; }
  .rule-field button { margin-bottom:0; }
  @media(max-width:420px) { section,.column { padding:8px; } .rule-field { grid-template-columns:1fr auto; } .rule-field > label:first-child { grid-column:1/-1; } }
`;

},
"index.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const constants_ts_1 = load("constants.js");
const device_health_card_ts_1 = load("device-health-card.js");
const device_health_card_editor_ts_1 = load("device-health-card-editor.js");
if (!customElements.get(constants_ts_1.TAG)) {
    customElements.define('device-health-card-editor', device_health_card_editor_ts_1.DeviceHealthCardEditor);
    customElements.define(constants_ts_1.TAG, device_health_card_ts_1.DeviceHealthCard);
    const host = window;
    host.customCards = host.customCards || [];
    host.customCards.push({ type: constants_ts_1.TAG, name: 'Device Health Card', description: 'Device-centric diagnostic table with configurable sensor columns, wildcard discovery and a visual editor.', preview: true });
}

},
"rendering/cells.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderCell = renderCell;
const dom_ts_1 = load("rendering/dom.js");
const diagnostics_ts_1 = load("core/diagnostics.js");
function renderReading(host, parent, r, col, c, showLabel = false) {
    if (showLabel && c.label) {
        const label = (0, dom_ts_1.el)('div', 'reading-label', c.label);
        label.title = c.label;
        parent.append(label);
    }
    const value = (0, dom_ts_1.el)(c.id ? 'button' : 'span', `value ${c.status}`);
    value.title = c.title;
    if (c.id) {
        value.type = 'button';
        value.setAttribute('aria-label', `${r.name}, ${col.name}${showLabel && c.label ? ' (' + c.label + ')' : ''}: ${c.text}`);
        value.addEventListener('click', () => host.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: c.id }, bubbles: true, composed: true })));
    }
    if (col.type === 'fault' && dom_ts_1.ICONS[c.status])
        value.append((0, dom_ts_1.icon)(dom_ts_1.ICONS[c.status]));
    value.append((0, dom_ts_1.el)('span', '', c.text));
    parent.append(value);
    if (c.bar !== undefined) {
        const bar = (0, dom_ts_1.el)('div', 'bar');
        bar.setAttribute('aria-hidden', 'true');
        const fill = (0, dom_ts_1.el)('div', `bar-fill ${c.status}`);
        fill.style.width = `${c.bar}%`;
        bar.append(fill);
        parent.append(bar);
    }
}
function renderCell(host, expandedCells, td, r, col, cell) {
    const values = cell.values;
    if (values.length === 1) {
        renderReading(host, td, r, col, values[0]);
        return;
    }
    const reading = (parent, v) => {
        const box = (0, dom_ts_1.el)('div', 'reading');
        renderReading(host, box, r, col, v, true);
        parent.append(box);
    };
    if (col.multi_layout === 'horizontal' || col.multi_layout === 'vertical') {
        const group = (0, dom_ts_1.el)('div', `multi-values${col.multi_layout === 'vertical' ? ' vertical' : ''}`);
        values.forEach(v => reading(group, v));
        td.append(group);
        return;
    }
    const key = JSON.stringify([r.id, col.id]);
    const main = (0, dom_ts_1.el)('div', 'expandable-main');
    const primary = (0, diagnostics_ts_1.primaryValue)(values, col);
    reading(main, primary);
    const toggle = (0, dom_ts_1.el)('button', 'expand-toggle');
    toggle.type = 'button';
    const details = (0, dom_ts_1.el)('div', 'expanded-readings');
    values.filter(v => v !== primary).forEach(v => reading(details, v));
    const sync = () => {
        const open = expandedCells.has(key);
        details.hidden = !open;
        details.style.display = open ? '' : 'none';
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', `${open ? 'Hide' : 'Show'} ${values.length - 1} additional ${col.name} readings for ${r.name}`);
        toggle.replaceChildren((0, dom_ts_1.el)('span', '', `+${values.length - 1}`), (0, dom_ts_1.icon)(open ? 'mdi:chevron-up' : 'mdi:chevron-down'));
    };
    toggle.addEventListener('click', () => {
        if (expandedCells.has(key))
            expandedCells.delete(key);
        else
            expandedCells.add(key);
        sync();
    });
    sync();
    main.append(toggle);
    td.append(main, details);
}

},
"rendering/dom.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ICONS = void 0;
exports.el = el;
exports.icon = icon;
function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls)
        node.className = cls;
    if (text !== undefined)
        node.textContent = text;
    return node;
}
function icon(name) {
    const i = el('ha-icon');
    i.setAttribute('icon', name);
    i.setAttribute('aria-hidden', 'true');
    return i;
}
exports.ICONS = { ok: 'mdi:check-circle-outline', critical: 'mdi:alert-circle', warning: 'mdi:alert-outline', unknown: 'mdi:help-circle-outline', neutral: 'mdi:minus-circle-outline' };

},
"rendering/styles.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CSS = void 0;
exports.CSS = `
  :host { display:block; min-width:0; container-type:inline-size; --dh-ok:var(--success-color,#4caf50); --dh-warning:var(--warning-color,#ff9800); --dh-critical:var(--error-color,#f44336); --dh-unknown:var(--secondary-text-color,#999); }
  ha-card { padding:16px; overflow:hidden; color:var(--primary-text-color); box-sizing:border-box; font-family:inherit; }
  .header,.controls,.summary,.filters { display:flex; align-items:center; flex-wrap:wrap; }
  .header { justify-content:space-between; gap:8px; margin-bottom:14px; }
  .heading { display:flex; align-items:center; gap:10px; font-size:1.25rem; font-weight:600; }
  .heading ha-icon { color:var(--primary-color); --mdc-icon-size:26px; flex-shrink:0; }
  .summary { gap:6px; font-size:.8rem; margin-left:auto; }
  .header[hidden],.heading[hidden],.summary[hidden],.controls[hidden],.search[hidden],.filters[hidden] { display:none; }
  .pill { font-weight:500; padding:3px 8px; border-radius:12px; background:var(--divider-color,rgba(127,127,127,.15)); color:var(--secondary-text-color); }
  .controls { gap:10px; justify-content:space-between; margin-bottom:12px; }
  .search { position:relative; flex:1 1 200px; min-width:160px; }
  .search ha-icon { position:absolute; left:8px; top:50%; transform:translateY(-50%); --mdc-icon-size:18px; color:var(--secondary-text-color); pointer-events:none; }
  .search input { width:100%; min-width:0; box-sizing:border-box; padding:8px 32px; border:1px solid var(--divider-color,rgba(127,127,127,.25)); border-radius:8px; background:var(--card-background-color,transparent); color:var(--primary-text-color); font-family:inherit; font-size:.875rem; outline:none; }
  .search input:focus { border-color:var(--primary-color); box-shadow:0 0 0 1px var(--primary-color); }
  button { font:inherit; cursor:pointer; color:inherit; }
  button:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; }
  .filters { gap:6px; }
  .filter { border:1px solid var(--divider-color,rgba(127,127,127,.25)); background:var(--card-background-color,transparent); color:var(--secondary-text-color); border-radius:16px; font-size:.775rem; font-weight:500; padding:4px 10px; }
  .filter:hover { background:var(--secondary-background-color,rgba(127,127,127,.1)); color:var(--primary-text-color); }
  .filter[aria-pressed=true] { background:var(--primary-color); border-color:var(--primary-color); color:var(--text-primary-color,#fff); }
  .scroll { overflow-x:auto; -webkit-overflow-scrolling:touch; border:1px solid var(--divider-color,rgba(127,127,127,.15)); border-radius:8px; }
  table { border-collapse:collapse; width:100%; min-width:100%; font-size:.875rem; text-align:left; color:var(--primary-text-color); }
  th { background:var(--table-header-background-color,var(--secondary-background-color,rgba(127,127,127,.08))); color:var(--secondary-text-color); font-weight:600; user-select:none; }
  th,td { padding:6px 8px; font-size:.8rem; white-space:nowrap; border-bottom:1px solid var(--divider-color,rgba(127,127,127,.15)); vertical-align:middle; }
  th:first-child,td:first-child { min-width:140px; }
  tr:last-child td { border-bottom:0; }
  th button { background:none; border:0; padding:0; font-weight:inherit; text-align:left; display:inline-flex; align-items:center; gap:4px; }
  th button:hover { color:var(--primary-text-color); }
  th button ha-icon { --mdc-icon-size:16px; color:var(--primary-color); }
  tbody tr:hover { background:var(--table-row-hover-color,rgba(127,127,127,.06)); }
  .device-cell { display:flex; flex-direction:column; gap:2px; max-width:260px; }
  .device { font-size:.875rem; font-weight:500; line-height:1.3; white-space:normal; overflow-wrap:anywhere; }
  a.device { color:var(--primary-text-color); text-decoration:none; text-decoration-color:var(--secondary-text-color); text-underline-offset:2px; align-self:flex-start; max-width:100%; }
  a.device:hover { color:var(--primary-color); text-decoration-line:underline; text-decoration-color:currentColor; }
  a.device:focus-visible { outline:2px solid var(--primary-color); outline-offset:2px; border-radius:2px; }
  .area { display:flex; align-items:center; gap:3px; min-width:0; font-size:.75rem; color:var(--secondary-text-color); }
  .area ha-icon { --mdc-icon-size:12px; flex-shrink:0; }
  .area span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .value { display:inline-flex; align-items:center; gap:4px; font-variant-numeric:tabular-nums; }
  button.value { background:transparent; padding:0; border:0; text-align:left; }
  button.value:hover { text-decoration:underline; }
  .value ha-icon { --mdc-icon-size:16px; }
  .ok { color:var(--dh-ok); } .warning { color:var(--dh-warning); } .critical { color:var(--dh-critical); }
  .unknown,.missing { color:var(--dh-unknown); } .missing { opacity:.65; }
  .bar { width:100%; min-width:45px; max-width:80px; height:4px; background:var(--divider-color,rgba(127,127,127,.2)); border-radius:3px; margin-top:2px; overflow:hidden; }
  .bar-fill { height:100%; background:currentColor; border-radius:3px; } .bar-fill.neutral { background:var(--primary-color); }
  .multi-values { display:flex; align-items:flex-start; gap:10px; }
  .reading { min-width:0; }
  .reading-label { font-size:.72rem; color:var(--secondary-text-color); line-height:1.3; max-width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; margin-bottom:2px; }
  .multi-values:not(.vertical) .reading+.reading { border-inline-start:1px solid var(--divider-color,rgba(127,127,127,.15)); padding-inline-start:10px; }
  .multi-values.vertical { flex-direction:column; gap:5px; align-items:stretch; }
  .multi-values.vertical .reading+.reading { border-top:1px solid var(--divider-color,rgba(127,127,127,.15)); padding-top:5px; }
  .expandable-main { display:flex; align-items:center; gap:6px; }
  .expand-toggle { display:inline-flex; align-items:center; gap:2px; font-size:.75rem; border:1px solid var(--divider-color,rgba(127,127,127,.25)); border-radius:8px; padding:2px 5px; background:var(--card-background-color,transparent); color:var(--secondary-text-color); }
  .expand-toggle ha-icon { --mdc-icon-size:12px; }
  .expand-toggle:hover { color:var(--primary-text-color); }
  .expanded-readings { display:grid; gap:5px; margin-top:5px; padding-top:5px; border-top:1px solid var(--divider-color,rgba(127,127,127,.15)); }
  .expanded-readings .reading-label { max-width:180px; }
  .metadata-notice { color:var(--secondary-text-color); font-size:.75rem; margin-bottom:8px; }
  .metadata-notice[hidden] { display:none; }
  .empty { color:var(--secondary-text-color); padding:12px; text-align:center; }
  @container (max-width:500px) { ha-card { padding:12px; } .filter { min-height:28px; } .controls { gap:8px; } }
`;

},
"services/device-registry.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deviceInfo = deviceInfo;
const integration_metadata_ts_1 = load("services/integration-metadata.js");
const matching_ts_1 = load("core/matching.js");
function deviceInfo(hass, config, metadata) {
    const byDevice = new Map(), allByDevice = new Map();
    for (const [id, entry] of Object.entries(hass.entities)) {
        if (!entry.device_id)
            continue;
        if (!allByDevice.has(entry.device_id))
            allByDevice.set(entry.device_id, []);
        allByDevice.get(entry.device_id).push(entry);
        if (entry.disabled_by)
            continue;
        if (!byDevice.has(entry.device_id))
            byDevice.set(entry.device_id, []);
        byDevice.get(entry.device_id).push({ ...entry, entity_id: id });
    }
    const rows = [];
    for (const [id, device] of Object.entries(hass.devices)) {
        if (device.disabled_by)
            continue;
        const name = device.name_by_user || device.name || id;
        const area = hass.areas?.[device.area_id ?? ""]?.name || '';
        const labels = (device.labels ?? []).flatMap(l => [l, hass.labels?.[l]?.name]);
        const integrations = (0, integration_metadata_ts_1.deviceIntegrations)(hass, device, allByDevice.get(id) ?? [], metadata);
        const fields = { integration: integrations.flatMap(i => [i.domain, i.name]), id: [id], name: [name], manufacturer: [device.manufacturer], model: [device.model, device.model_id], area: [area || null, device.area_id], label: labels };
        const test = (rule) => Object.entries(rule).every(([k, v]) => (0, matching_ts_1.matches)(fields[k], v));
        if (!config.devices.include.some(test) || config.devices.exclude.some(test))
            continue;
        rows.push({ id, name, area, manufacturer: device.manufacturer, model: device.model, integrations, entries: byDevice.get(id) ?? [] });
    }
    return rows;
}

},
"services/integration-metadata.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.configEntryIds = configEntryIds;
exports.registrySignature = registrySignature;
exports.integrationMetadata = integrationMetadata;
exports.usableMetadata = usableMetadata;
exports.integrationName = integrationName;
exports.deviceIntegrations = deviceIntegrations;
// Cache by connection and config-entry IDs, not registry object identity.
// Retain a confirmed mapping across reconnects only for the same entry set.
const integrationCache = new WeakMap();
const registrySignatures = new WeakMap();
const metadataTimeout = 5000, metadataRetryDelay = 5000;
function configEntryIds(device) {
    return [...new Set([...(device.config_entries ?? []), device.config_entry_id, device.primary_config_entry].filter((id) => Boolean(id)))];
}
function registrySignature(devices) {
    if (!registrySignatures.has(devices))
        registrySignatures.set(devices, JSON.stringify([...new Set(Object.values(devices).flatMap(configEntryIds))].sort()));
    return registrySignatures.get(devices);
}
function integrationMetadata(hass) {
    if (!hass?.devices || typeof hass.callWS !== 'function')
        return null;
    const key = hass.connection || hass.devices, signature = registrySignature(hass.devices);
    let cached = integrationCache.get(key);
    if (!cached || cached.signature !== signature || (cached.result?.failed && Date.now() >= cached.retryAfter)) {
        const pending = { signature, result: null, promise: null, retryAfter: Infinity };
        cached = pending;
        let timer;
        const timeout = new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('Integration metadata request timed out')), metadataTimeout);
        });
        cached.promise = Promise.race([Promise.resolve().then(() => hass.callWS({ type: 'config_entries/get' })), timeout])
            .then(entries => ({ entries: new Map(entries.map(e => [e.entry_id, e])), failed: false }))
            .catch(() => ({ entries: new Map(), failed: true })).then(result => {
            clearTimeout(timer);
            pending.result = result;
            pending.retryAfter = Date.now() + metadataRetryDelay;
            return result;
        });
        integrationCache.set(key, cached);
    }
    return cached;
}
function usableMetadata(owner, request) {
    if (request?.result && !request.result.failed) {
        owner._confirmedMetadata = { signature: request.signature, result: request.result };
        return request.result;
    }
    if (request && owner._confirmedMetadata?.signature === request.signature)
        return owner._confirmedMetadata.result;
    return request?.result;
}
function integrationName(hass, domain) {
    const label = hass.localize?.(`component.${domain}.title`);
    return label && label !== `component.${domain}.title` ? label : ({ shelly: 'Shelly', tplink_omada: 'TP-Link Omada', mqtt: 'MQTT', esphome: 'ESPHome' }[domain] || domain);
}
function deviceIntegrations(hass, device, entries, metadata) {
    const ids = configEntryIds(device);
    const domains = new Set();
    for (const id of ids) {
        const entry = metadata?.entries.get(id);
        if (entry?.domain)
            domains.add(entry.domain);
    }
    // Entity platform is an authoritative fallback when exposed by the frontend.
    for (const entry of entries)
        if (entry.platform)
            domains.add(entry.platform);
    return [...domains].sort().map(domain => ({ domain, name: integrationName(hass, domain) }));
}

},
"types.js": function(module,exports,load) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });

}
};
const cache=Object.create(null);
function load(id) {
  if (cache[id]) return cache[id].exports;
  const module={exports:{}}; cache[id]=module;
  modules[id](module,module.exports,load);
  return module.exports;
}
load('index.js');
})();
