import { deviceKeys, entityKeys, filterOptions, isObject } from './constants.ts';
import { displayOptions, normalize, selector } from './config.ts';
import { resolve } from './core/matching.ts';
import { deviceInfo } from './services/device-registry.ts';
import { integrationMetadata, usableMetadata } from './services/integration-metadata.ts';
import { el } from './rendering/dom.ts';
import { button, check, input, select, setOptions } from './editor/controls.ts';
import { picker } from './editor/picker.ts';
import { EDITOR_CSS } from './editor/styles.ts';
import type {
    MetadataOwner,
    MetadataRequest,
    HomeAssistant,
    DraftConfig,
    DraftColumn,
    DeviceInfo,
    DeviceSelector,
    EntitySelector,
    EntityKey,
    Selector,
    Pattern,
    PickerOption,
    Visibility,
} from './types.ts';
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
type Panel = HTMLDetailsElement & {
    _panelKey: unknown;
};
type RuleMove = ((delta: number) => void) & {
    up: boolean;
    down: boolean;
};
export class DeviceHealthCardEditor extends HTMLElement {
    _confirmedMetadata?: MetadataOwner['_confirmedMetadata'];
    private _expanded: Set<unknown>;
    private _root: HTMLDivElement;
    private _received?: string;
    private _emitted: string | null = null;
    private _draft!: DraftConfig;
    private _registry?: unknown[];
    private _hass?: HomeAssistant;
    private _integrationRequest?: MetadataRequest | null;
    private _coverage: {
        column: DraftColumn;
        node: HTMLElement;
    }[] = [];
    private _sortSelect: HTMLSelectElement | null = null;
    private _error?: HTMLDivElement;
    private _deviceCount!: HTMLElement;
    constructor() {
        super();
        this.attachShadow({ mode: 'open' });
        const style = el('style');
        style.textContent = EDITOR_CSS;
        this._expanded = new Set();
        this._root = el('div', 'editor');
        this.shadowRoot!.append(style, this._root);
    }
    setConfig(config: DraftConfig) {
        // HA echoes config-changed back into setConfig. Do not lose focus or draft state.
        const signature = JSON.stringify(config);
        if (signature === this._emitted) {
            this._received = signature;
            return;
        }
        if (signature === this._received && this._emitted === null) {
            return;
        }
        this._received = signature;
        this._emitted = null;
        this._draft = clone(config);
        this._draft.devices ??= { include: [] };
        this._draft.devices.include ??= [];
        this._draft.columns ??= [];
        delete this._draft.show_status;
        if (this._draft.show_controls !== undefined) {
            const options = displayOptions(this._draft);
            this._draft.show_search = options.show_search;
            this._draft.show_filters = options.show_filters;
            delete this._draft.show_controls;
        }
        if (this._draft.sort?.by === 'status') {
            this._draft.sort.by = 'device';
        }
        this._render();
    }
    set hass(hass: HomeAssistant) {
        const registry = [hass?.devices, hass?.entities, hass?.areas, hass?.labels];
        const changed = !this._registry || registry.some((r, i) => r !== this._registry![i]);
        this._hass = hass;
        this._registry = registry;
        const request = integrationMetadata(hass);
        if (request !== this._integrationRequest) {
            this._integrationRequest = request;
            if (request && !request.result) {
                request
                    .promise!.then(() => {
                        if (this._integrationRequest === request && this._draft) {
                            this._render();
                        }
                    })
                    .catch((error: unknown) => {
                        console.error(
                            'Device Health Card: Failed to refresh editor integration metadata',
                            error,
                        );
                    });
            }
        }
        if (changed && this._draft) {
            this._render();
        }
    }
    _panel(key: unknown, title: string, body: HTMLElement, cls = '') {
        const details = el('details', `panel ${cls}`) as Panel;
        details._panelKey = key;
        details.open = this._expanded.has(key);
        details.append(el('summary', '', title), body);
        return details;
    }
    _section(_title: string, hint?: string) {
        const s = el('section');
        if (hint) {
            s.append(el('p', 'hint', hint));
        }
        return s;
    }
    _deviceChoices() {
        const h = this._hass;
        if (!h?.devices || !h?.entities) {
            return [];
        }
        return deviceInfo(
            h,
            { devices: { include: [{ name: '*' }], exclude: [] } },
            usableMetadata(this, this._integrationRequest),
        ).sort(
            (a, b) =>
                a.name.localeCompare(b.name) ||
                a.integrations
                    .map((i) => i.domain)
                    .join()
                    .localeCompare(b.integrations.map((i) => i.domain).join()),
        );
    }
    _deviceDetails(d: DeviceInfo | undefined) {
        if (!d) {
            return 'Device no longer available';
        }
        return [
            d.integrations.length
                ? d.integrations
                      .map((i) => i.name + (i.name === i.domain ? '' : ` (${i.domain})`))
                      .join(', ')
                : 'Integration unknown',
            d.area,
            d.model,
        ]
            .filter(Boolean)
            .join(' · ');
    }
    _devicePicker(onPick: (id: string) => void, excluded: Set<string>) {
        return picker(
            'Select an existing device',
            'Type a device name or integration…',
            () =>
                this._deviceChoices()
                    .filter((d) => !excluded.has(d.id))
                    .map((d) => ({
                        value: d.id,
                        name: d.name,
                        details: this._deviceDetails(d),
                        search: [d.name, this._deviceDetails(d), d.id].join(' '),
                    })),
            onPick,
            'No matching devices.',
        );
    }
    _ruleActions(picker: HTMLElement, button: HTMLElement) {
        const actions = el('div', 'rule-actions');
        actions.append(picker, el('div', 'or-divider', 'or'), button);
        return actions;
    }
    _change(rebuild = false) {
        if (rebuild) {
            this._render();
        } else {
            this._refresh();
        }
        let config;
        try {
            normalize(this._draft);
            config = clone(this._draft);
        } catch {
            return;
        }
        const signature = JSON.stringify(config);
        if (signature === (this._emitted ?? this._received)) {
            return;
        }
        this._emitted = signature;
        this.dispatchEvent(
            new CustomEvent('config-changed', {
                detail: { config },
                bubbles: true,
                composed: true,
            }),
        );
    }
    _matchedDevices() {
        const h = this._hass,
            d = this._draft.devices;
        if (!h?.devices || !h?.entities) {
            return null;
        }
        try {
            return deviceInfo(
                h,
                {
                    devices: {
                        include: d.include.map((r) =>
                            selector(r, deviceKeys, 'name', 'Device selector'),
                        ),
                        exclude: (d.exclude ?? []).map((r) =>
                            selector(r, deviceKeys, 'name', 'Device exclusion'),
                        ),
                    },
                },
                usableMetadata(this, this._integrationRequest),
            );
        } catch {
            return null;
        }
    }
    _sortOptions(): [string, string][] {
        return [
            ['device', 'Device'],
            ...this._draft.columns.map(
                (c, i) => [c.id ?? `column_${i}`, c.name || `Column ${i + 1}`] as [string, string],
            ),
        ];
    }
    _refresh() {
        if (!this._error) {
            return;
        }
        try {
            normalize(this._draft);
            this._error.hidden = true;
        } catch (e) {
            this._error.hidden = false;
            this._error.textContent = `${(e as Error).message}. Changes are not applied until the configuration is valid.`;
        }
        if (this._sortSelect) {
            setOptions(this._sortSelect, this._sortOptions(), this._draft.sort?.by ?? 'device');
        }
        const devices = this._matchedDevices();
        const metadata = usableMetadata(this, this._integrationRequest);
        this._deviceCount.textContent =
            this._integrationRequest && !metadata
                ? 'Loading integration metadata…'
                : metadata?.failed
                  ? 'Integration metadata unavailable; integration filtering may not work.'
                  : devices === null
                    ? 'Device matching preview unavailable.'
                    : `${devices.length} matching device${devices.length === 1 ? '' : 's'}${
                          devices.length
                              ? ': ' +
                                devices
                                    .slice(0, 8)
                                    .map((d) => d.name)
                                    .join(', ') +
                                (devices.length > 8 ? '…' : '')
                              : ''
                      }`;
        this._coverage.forEach(({ column, node }) => {
            if (devices === null) {
                node.textContent = '';
                return;
            }
            try {
                const rules = this._columnRules(column).map((r) =>
                    selector(r, entityKeys, 'entity', 'Entity selector'),
                );
                const results = devices.map((d) =>
                    resolve(
                        d.entries,
                        { match: rules, match_mode: column.match_mode },
                        this._hass?.states ?? {},
                    ),
                );
                if (column.match_mode === 'multiple') {
                    node.textContent = `${results.filter((r) => r.entries!.length).length}/${devices.length} devices matched; ${results.reduce((n, r) => n + r.entries!.length, 0)} matching entities.`;
                    return;
                }
                node.textContent = `${results.filter((r) => r.id).length}/${devices.length} devices matched; ${results.filter((r) => r.ambiguous).length} ambiguous.`;
            } catch {
                node.textContent = 'Complete the entity selector to preview matches.';
            }
        });
    }
    _sampleOptions(devices: DeviceInfo[] | null): PickerOption<EntitySelector>[] {
        const opts: PickerOption<EntitySelector>[] = [];
        if (!devices) {
            return opts;
        }
        for (const d of [...devices].sort((a, b) => a.name.localeCompare(b.name))) {
            for (const e of [...d.entries].sort((a, b) => a.entity_id.localeCompare(b.entity_id))) {
                const name = e.original_name || e.name;
                const domain = e.entity_id.split('.')[0];
                const details = [d.name, this._deviceDetails(d), e.entity_id]
                    .filter(Boolean)
                    .join(' · ');
                const search = [
                    name,
                    details,
                    domain,
                    this._hass?.states?.[e.entity_id]?.attributes?.friendly_name,
                ]
                    .filter(Boolean)
                    .join(' ');
                if (name) {
                    opts.push({
                        value: { name, domain },
                        name: `${name} (match by name)`,
                        details,
                        search,
                    });
                }
                opts.push({
                    value: { entity: e.entity_id },
                    name: `${e.entity_id} (exact ID)`,
                    details: [d.name, this._deviceDetails(d), name].filter(Boolean).join(' · '),
                    search,
                });
            }
        }
        return opts;
    }
    _rule<K extends string>(
        raw: Selector<K> | string,
        keys: K[],
        shortcut: K,
        update: (value: Selector<K>, rebuild: boolean) => void,
        remove: () => void,
        move?: RuleMove,
    ) {
        const rule: Selector<K> =
            typeof raw === 'string' ? ({ [shortcut]: raw } as Selector<K>) : raw;
        const rows = (Object.entries(rule) as [K, Pattern][]).flatMap(([key, value]) =>
            (Array.isArray(value) ? value : [value]).map((pattern) => ({ key, pattern })),
        );
        if (!rows.length) {
            rows.push({ key: shortcut, pattern: '' });
        }
        // Preserve the existing selector schema: alternatives of the same key are ORed.
        const commit = (rebuild: boolean) => {
            const grouped = new Map<K, string[]>();
            for (const { key, pattern } of rows) {
                if (!grouped.has(key)) {
                    grouped.set(key, []);
                }
                grouped.get(key)!.push(pattern);
            }
            update(
                Object.fromEntries(
                    [...grouped].map(([key, patterns]) => [
                        key,
                        patterns.length === 1 ? patterns[0] : patterns,
                    ]),
                ) as Selector<K>,
                rebuild,
            );
        };
        const box = el('div', 'rule');
        const heading = el('div', 'line');
        heading.append(el('span', 'hint grow', 'Same field: OR. Different fields: AND.'));
        if (move) {
            heading.append(
                button('↑', () => move(-1), '', !move.up),
                button('↓', () => move(1), '', !move.down),
            );
        }
        heading.append(button('Remove rule', remove, 'remove'));
        box.append(heading);
        rows.forEach((row, index) => {
            const line = el('div', 'rule-field');
            line.append(
                select(
                    'Match field',
                    row.key,
                    keys.map((k) => [k, k]),
                    (next) => {
                        row.key = next;
                        commit(true);
                    },
                ),
            );
            let customPattern: HTMLLabelElement | undefined;
            if (
                (keys as readonly string[]) === deviceKeys &&
                ['integration', 'area', 'label'].includes(row.key)
            ) {
                const kind = row.key;
                const title = kind[0].toUpperCase() + kind.slice(1);
                const options: [string, string][] =
                    kind === 'integration'
                        ? [
                              ...new Map(
                                  this._deviceChoices().flatMap((d) =>
                                      d.integrations.map(
                                          (i) => [i.domain, i.name] as [string, string],
                                      ),
                                  ),
                              ).entries(),
                          ]
                        : Object.entries(
                              this._hass?.[kind === 'area' ? 'areas' : 'labels'] ?? {},
                          ).map(([id, item]) => [id, item.name || id] as [string, string]);
                options.sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]));
                // Existing name-based rules remain unchanged until the user selects a new value.
                const exact = options.find(([id]) => id === row.pattern);
                const named = options.filter(([, name]) => name === row.pattern);
                const custom = ':custom:'; // Not a valid HA registry ID or integration domain.
                const selected =
                    exact?.[0] ?? (named.length === 1 ? named[0][0] : row.pattern ? custom : '');
                customPattern = input(`Custom ${kind} pattern`, row.pattern, (v) => {
                    row.pattern = v;
                    commit(false);
                });
                customPattern.hidden = selected !== custom;
                line.append(
                    select(
                        title,
                        selected,
                        [
                            ['', `Select ${kind}…`],
                            ...options.map(
                                ([id, name]) =>
                                    [
                                        id,
                                        kind === 'integration' && name !== id
                                            ? `${name} (${id})`
                                            : name,
                                    ] as [string, string],
                            ),
                            [custom, 'Custom pattern…'],
                        ],
                        (v) => {
                            if (v === custom) {
                                customPattern!.hidden = false;
                                customPattern!.querySelector('input')!.focus();
                                return;
                            }
                            row.pattern = v;
                            commit(true);
                        },
                    ),
                );
            } else {
                line.append(
                    input('Pattern', row.pattern, (v) => {
                        row.pattern = v;
                        commit(false);
                    }),
                );
            }
            line.append(
                button(
                    'Remove field',
                    () => {
                        rows.splice(index, 1);
                        commit(true);
                    },
                    'remove',
                    rows.length === 1,
                ),
            );
            box.append(line);
            if (customPattern) {
                box.append(customPattern);
            }
        });
        box.append(
            button(
                '+ Add match field',
                () => {
                    rows.push({ key: rows.at(-1)!.key, pattern: '' });
                    commit(true);
                },
                'add',
            ),
        );
        return box;
    }
    _deviceRules(section: HTMLElement, key: 'include' | 'exclude') {
        const list = this._draft.devices[key] ?? [];
        const choices = this._deviceChoices();
        list.forEach((rule, index) => {
            if (
                isObject(rule) &&
                Object.keys(rule).length === 1 &&
                typeof rule.id === 'string' &&
                !/[?*]/.test(rule.id)
            ) {
                const d = choices.find((d) => d.id === rule.id);
                const box = el('div', 'rule');
                const line = el('div', 'line');
                const info = el('div', 'grow');
                info.append(
                    el('h4', '', d?.name ?? 'Unknown device'),
                    el('p', 'hint', this._deviceDetails(d)),
                );
                info.title = rule.id;
                line.append(
                    info,
                    button(
                        'Remove device',
                        () => {
                            list.splice(index, 1);
                            this._change(true);
                        },
                        'remove',
                    ),
                );
                box.append(line);
                section.append(box);
            } else {
                section.append(
                    this._rule(
                        rule,
                        deviceKeys,
                        'name',
                        (next, rebuild) => {
                            list[index] = next;
                            this._change(rebuild);
                        },
                        () => {
                            list.splice(index, 1);
                            this._change(true);
                        },
                    ),
                );
            }
        });
        const picker = this._devicePicker(
            (id) => {
                this._draft.devices[key] = list;
                list.push({ id });
                this._change(true);
            },
            new Set(
                list
                    .filter(
                        (r) =>
                            isObject(r) && Object.keys(r).length === 1 && typeof r.id === 'string',
                    )
                    .map((r) => (r as DeviceSelector).id as string),
            ),
        );
        section.append(
            this._ruleActions(
                picker,
                button(
                    '+ Add wildcard / rule',
                    () => {
                        this._draft.devices[key] = list;
                        list.push({ name: '' });
                        this._change(true);
                    },
                    'add',
                ),
            ),
        );
    }
    _columnRules(c: DraftColumn): (EntitySelector | string)[] {
        return (
            c.match ?? [
                Object.fromEntries(
                    entityKeys
                        .filter((k) => k !== 'name' && c[k] !== undefined)
                        .map((k) => [k, c[k as Exclude<EntityKey, 'name'>]]),
                ),
            ]
        );
    }
    _writeRules(c: DraftColumn, rules: (EntitySelector | string)[]) {
        for (const k of entityKeys) {
            if (k !== 'name') {
                delete c[k];
            }
        }
        c.match = rules;
    }
    _materializeIds() {
        this._draft.columns.forEach((c, i) => {
            c.id ??= `column_${i}`;
        });
    }
    _column(c: DraftColumn, index: number) {
        const cols = this._draft.columns,
            box = el('div', 'column-body'),
            head = el('div', 'line');
        const move = (delta: number) => {
            this._materializeIds();
            const [item] = cols.splice(index, 1);
            cols.splice(index + delta, 0, item);
            this._change(true);
        };
        head.append(
            button('↑ Move up', () => move(-1), '', index === 0),
            button('↓ Move down', () => move(1), '', index === cols.length - 1),
            button(
                'Remove',
                () => {
                    this._materializeIds();
                    if (this._draft.sort?.by === c.id) {
                        this._draft.sort!.by = 'device';
                    }
                    cols.splice(index, 1);
                    this._change(true);
                },
                'remove',
            ),
        );
        box.append(head);
        const general = el('div', 'column-fields');
        general.append(
            input('Column name', c.name, (v) => {
                c.name = v;
                box.parentElement!.querySelector('summary')!.textContent =
                    `Column ${index + 1} · ${v || 'Unnamed'}`;
                this._change();
            }),
            select(
                'Display type',
                c.type ?? 'value',
                [
                    ['value', 'Value'],
                    ['number', 'Number'],
                    ['fault', 'Fault / OK'],
                ],
                (v) => {
                    c.type = v;
                    if (v !== 'number') {
                        delete c.thresholds;
                        delete c.bar;
                        delete c.decimals;
                    }
                    if (v !== 'fault') {
                        delete c.alert_state;
                    }
                    this._change(true);
                },
            ),
        );
        box.append(general);
        const matching = el('div', 'column-fields');
        matching.append(
            select(
                'Match mode',
                c.match_mode ?? 'single',
                [
                    ['single', 'Single entity'],
                    ['multiple', 'Multiple entities'],
                ],
                (v) => {
                    c.match_mode = v;
                    this._change(true);
                },
            ),
        );
        if (c.match_mode === 'multiple') {
            matching.append(
                select(
                    'Multiple entity layout',
                    c.multi_layout ?? 'horizontal',
                    [
                        ['horizontal', 'Horizontal'],
                        ['vertical', 'Vertical'],
                        ['expandable', 'Expandable'],
                    ],
                    (v) => {
                        c.multi_layout = v;
                        this._change();
                    },
                ),
            );
        }
        box.append(matching);
        box.append(
            check('Required sensor (flag if missing)', c.required === true, (v) => {
                c.required = v;
                this._change();
            }),
        );
        if (c.type === 'fault') {
            box.append(
                select(
                    'Fault when state is',
                    c.alert_state ?? 'on',
                    [
                        ['on', 'On'],
                        ['off', 'Off'],
                    ],
                    (v) => {
                        c.alert_state = v;
                        this._change();
                    },
                ),
            );
        }
        if (c.type === 'number') {
            box.append(
                input(
                    'Decimal places (blank = HA default)',
                    c.decimals,
                    (v) => {
                        if (v === null) {
                            delete c.decimals;
                        } else {
                            c.decimals = v;
                        }
                        this._change();
                    },
                    'number',
                ),
            );
            box.append(
                check('Color by warning / critical thresholds', !!c.thresholds, (v) => {
                    if (v) {
                        c.thresholds = { warning: null, critical: null };
                    } else {
                        delete c.thresholds;
                    }
                    this._change(true);
                }),
            );
            if (c.thresholds) {
                const g = el('div', 'grid');
                for (const k of ['warning', 'critical'] as const) {
                    g.append(
                        input(
                            k === 'warning' ? 'Warning ≥' : 'Critical ≥',
                            c.thresholds[k],
                            (v) => {
                                c.thresholds![k] = v;
                                this._change();
                            },
                            'number',
                        ),
                    );
                }
                box.append(
                    g,
                    el('p', 'hint', 'Use limits appropriate for the device and reported unit.'),
                );
            }
            box.append(
                check('Show progress bar', !!c.bar, (v) => {
                    if (v) {
                        c.bar = { min: 0, max: 100 };
                    } else {
                        delete c.bar;
                    }
                    this._change(true);
                }),
            );
            if (c.bar) {
                const g = el('div', 'grid');
                for (const k of ['min', 'max'] as const) {
                    g.append(
                        input(
                            k === 'min' ? 'Bar minimum' : 'Bar maximum',
                            c.bar[k],
                            (v) => {
                                c.bar![k] = v;
                                this._change();
                            },
                            'number',
                        ),
                    );
                }
                box.append(g);
            }
        }
        box.append(
            el('h4', '', 'Entity matching'),
            el(
                'p',
                'hint',
                c.match_mode === 'multiple'
                    ? 'All matching rules contribute entities, without duplicates. Each reading is evaluated independently. A required column needs at least one match.'
                    : 'Each rule can match a different sensor type or naming convention. Rules are tried in order for each device; the first matching rule is used. Multiple matches within a rule are ambiguous.',
            ),
        );
        const rules = this._columnRules(c);
        rules.forEach((r, i) => {
            const shift = (delta: number) => {
                const [item] = rules.splice(i, 1);
                rules.splice(i + delta, 0, item);
                this._writeRules(c, rules);
                this._change(true);
            };
            shift.up = i > 0;
            shift.down = i < rules.length - 1;
            box.append(
                this._rule(
                    r,
                    entityKeys,
                    'entity',
                    (next, rebuild) => {
                        rules[i] = next;
                        this._writeRules(c, rules);
                        this._change(rebuild);
                    },
                    () => {
                        rules.splice(i, 1);
                        this._writeRules(c, rules);
                        this._change(true);
                    },
                    shift,
                ),
            );
        });
        const sample = picker(
            'Add rule from an existing entity',
            'Type an entity name, ID or device…',
            () => this._sampleOptions(this._matchedDevices()),
            (rule) => {
                const empty = rules.findIndex(
                    (r) =>
                        isObject(r) &&
                        (!Object.keys(r).length ||
                            (Object.keys(r).length === 1 && r.entity === '')),
                );
                if (empty !== -1) {
                    rules[empty] = rule;
                } else {
                    rules.push(rule);
                }
                this._writeRules(c, rules);
                this._change(true);
            },
            'No matching entities on the selected devices.',
        );
        box.append(
            this._ruleActions(
                sample,
                button(
                    '+ Add matching rule',
                    () => {
                        rules.push({ entity: '' });
                        this._writeRules(c, rules);
                        this._change(true);
                    },
                    'add',
                ),
            ),
        );
        const coverage = el('p', 'hint');
        this._coverage.push({ column: c, node: coverage });
        box.append(coverage);
        return this._panel(c, `Column ${index + 1} · ${c.name || 'Unnamed'}`, box, 'column');
    }
    _render() {
        const d = this._draft;
        if (!d) {
            return;
        }
        for (const panel of this._root.querySelectorAll<Panel>('details.panel')) {
            if (panel.open) {
                this._expanded.add(panel._panelKey);
            } else {
                this._expanded.delete(panel._panelKey);
            }
        }
        this._coverage = [];
        this._sortSelect = null;
        this._error = el('div', 'error');
        this._error.setAttribute('role', 'alert');
        const general = this._section('General');
        general.append(
            input('Title', d.title ?? 'Device Health', (v) => {
                d.title = v;
                this._change();
            }),
        );
        const checks = el('div', 'line');
        for (const [key, label] of [
            ['show_header', 'Show header'],
            ['show_summary', 'Show device count'],
            ['show_search', 'Show search'],
            ['show_filters', 'Show filters'],
        ] as [keyof Visibility, string][]) {
            checks.append(
                check(label, d[key] !== false, (v) => {
                    d[key] = v;
                    this._change();
                }),
            );
        }
        general.append(checks);
        const sort = el('div', 'grid');
        const by = select(
            'Default sort column',
            d.sort?.by ?? 'device',
            this._sortOptions(),
            (v) => {
                d.sort = { ...d.sort, by: v, direction: d.sort?.direction ?? 'asc' };
                this._change();
            },
        );
        this._sortSelect = by.querySelector('select');
        sort.append(
            by,
            select(
                'Sort direction',
                d.sort?.direction ?? 'asc',
                [
                    ['asc', 'Ascending'],
                    ['desc', 'Descending'],
                ],
                (v) => {
                    d.sort = { ...d.sort, by: d.sort?.by ?? 'device', direction: v };
                    this._change();
                },
            ),
        );
        general.append(
            sort,
            select('Default filter', d.default_filter ?? 'all', filterOptions, (v) => {
                d.default_filter = v;
                this._change();
            }),
            el(
                'p',
                'hint',
                'Applied when the card opens, even if filters are hidden. None shows all selected devices.',
            ),
        );
        const devices = this._section(
            'Devices',
            'Include rules are ORed; exclusions override includes. Use * and ? as wildcards, or pick an exact device.',
        );
        const includes = el('section'),
            excludes = el('section');
        this._deviceRules(includes, 'include');
        this._deviceRules(excludes, 'exclude');
        devices.append(
            this._panel('include', 'Include devices', includes),
            this._panel('exclude', 'Exclude devices', excludes),
        );
        this._deviceCount = el('p', 'hint');
        devices.append(this._deviceCount);
        const columns = this._section(
            'Columns',
            'Each device has one row. Choose the sensors and display type for each column. Changing type clears options that do not apply.',
        );
        d.columns.forEach((c, i) => columns.append(this._column(c, i)));
        columns.append(
            button(
                '+ Add column',
                () => {
                    this._materializeIds();
                    const used = new Set(d.columns.map((c) => c.id));
                    let n = d.columns.length;
                    while (used.has(`column_${n}`)) {
                        n++;
                    }
                    const column: DraftColumn = {
                        id: `column_${n}`,
                        name: 'New column',
                        type: 'value',
                        match: [{ entity: '' }],
                    };
                    d.columns.push(column);
                    this._expanded.add(column);
                    this._change(true);
                },
                'add',
            ),
        );
        this._root.replaceChildren(
            this._error,
            this._panel('general', 'General', general),
            this._panel('devices', 'Devices', devices),
            this._panel('columns', 'Columns', columns),
        );
        this._refresh();
    }
}
