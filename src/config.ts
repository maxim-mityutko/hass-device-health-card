import { deviceKeys, entityKeys, filterOptions, isObject } from './constants.ts';
import { patternOK } from './core/matching.ts';
import type {
    CardConfig,
    Column,
    ColumnType,
    MatchMode,
    MultiLayout,
    Selector,
    Visibility,
    Filter,
    Sort,
} from './types.ts';
export function selector<K extends string>(
    raw: unknown,
    keys: readonly K[],
    shortcut: K,
    path: string,
): Selector<K> {
    const obj = typeof raw === 'string' ? { [shortcut]: raw } : raw;
    if (
        !isObject(obj) ||
        !Object.keys(obj).length ||
        Object.keys(obj).some((k) => !keys.includes(k as K) || !patternOK(obj[k]))
    ) {
        throw new Error(`${path}: expected a selector with ${keys.join(', ')}`);
    }
    return obj as Selector<K>;
}
export function displayOptions(
    config:
        | (Partial<Visibility> & {
              show_controls?: unknown;
          })
        | Record<string, unknown>,
): Visibility {
    // Legacy show_controls was a master switch. New explicit options take precedence.
    return {
        show_header: config.show_header !== false,
        show_summary: config.show_summary !== false,
        show_search: (config.show_search ?? config.show_controls) !== false,
        show_filters: (config.show_filters ?? config.show_controls) !== false,
    };
}
export function normalize(config: unknown): CardConfig {
    if (!isObject(config)) {
        throw new Error('Expected card configuration');
    }
    const devices = config.devices;
    if (!isObject(devices) || !Array.isArray(devices.include) || !devices.include.length) {
        throw new Error('devices.include must contain at least one device selector');
    }
    if (devices.exclude !== undefined && !Array.isArray(devices.exclude)) {
        throw new Error('devices.exclude must be a list');
    }
    if (!Array.isArray(config.columns) || !config.columns.length) {
        throw new Error('columns must contain at least one column');
    }
    const ids = new Set(['device', 'status']);
    const columns: Column[] = config.columns.map((c: unknown, i): Column => {
        const path = `columns[${i}]`;
        if (!isObject(c) || typeof c.name !== 'string' || !c.name.trim()) {
            throw new Error(`${path}.name is required`);
        }
        const id = c.id ?? `column_${i}`;
        if (typeof id !== 'string' || !id || ids.has(id)) {
            throw new Error(`${path}.id must be unique (device and status are reserved)`);
        }
        ids.add(id);
        const type = (c.type ?? 'value') as ColumnType;
        if (!['value', 'number', 'fault'].includes(type)) {
            throw new Error(`${path}.type must be value, number or fault`);
        }
        const match_mode = (c.match_mode ?? 'single') as MatchMode,
            multi_layout = (c.multi_layout ?? 'horizontal') as MultiLayout;
        if (!['single', 'multiple'].includes(match_mode)) {
            throw new Error(`${path}.match_mode must be single or multiple`);
        }
        if (!['horizontal', 'vertical', 'expandable'].includes(multi_layout)) {
            throw new Error(`${path}.multi_layout must be horizontal, vertical or expandable`);
        }
        const direct = Object.fromEntries(
            entityKeys.filter((k) => k !== 'name' && c[k] !== undefined).map((k) => [k, c[k]]),
        );
        if (c.match !== undefined && Object.keys(direct).length) {
            throw new Error(`${path}: use match or inline entity selectors, not both`);
        }
        const rules = c.match ?? [direct];
        if (!Array.isArray(rules) || !rules.length) {
            throw new Error(`${path}.match must be a non-empty list`);
        }
        const match = rules.map((r, j) => selector(r, entityKeys, 'entity', `${path}.match[${j}]`));
        const thresholds = c.thresholds;
        if (
            thresholds !== undefined &&
            (type !== 'number' ||
                !isObject(thresholds) ||
                !Number.isFinite(thresholds.warning) ||
                !Number.isFinite(thresholds.critical) ||
                (thresholds.warning as number) >= (thresholds.critical as number))
        ) {
            throw new Error(`${path}.thresholds requires number type and warning < critical`);
        }
        if (
            c.bar !== undefined &&
            (type !== 'number' ||
                !isObject(c.bar) ||
                !Number.isFinite(c.bar.min) ||
                !Number.isFinite(c.bar.max) ||
                (c.bar.min as number) >= (c.bar.max as number))
        ) {
            throw new Error(`${path}.bar requires number type and min < max`);
        }
        if (
            c.decimals !== undefined &&
            (type !== 'number' ||
                !Number.isInteger(c.decimals) ||
                (c.decimals as number) < 0 ||
                (c.decimals as number) > 6)
        ) {
            throw new Error(`${path}.decimals must be 0–6 for number columns`);
        }
        if (
            c.alert_state !== undefined &&
            (type !== 'fault' || !['on', 'off'].includes(c.alert_state as string))
        ) {
            throw new Error(
                `${path}.alert_state must be on or off for fault columns (quote YAML values)`,
            );
        }
        return {
            ...c,
            id,
            name: c.name,
            type,
            match,
            match_mode,
            multi_layout,
            required: c.required === true,
            alert_state: c.alert_state ?? 'on',
        } as Column;
    });
    const inputSort = config.sort as Partial<Sort> | undefined;
    const sort =
        inputSort?.by === 'status'
            ? { ...inputSort, by: 'device' }
            : (inputSort ?? { by: 'device', direction: 'asc' });
    if (
        !isObject(sort) ||
        !ids.has(sort.by as string) ||
        !['asc', 'desc'].includes(sort.direction ?? 'asc')
    ) {
        throw new Error('sort: use a column id or device, and asc/desc');
    }
    const default_filter = (config.default_filter ?? 'all') as Filter;
    if (!filterOptions.some(([id]) => id === default_filter)) {
        throw new Error('default_filter must be all, issues, critical or unknown');
    }
    return {
        ...config,
        ...displayOptions(config),
        default_filter,
        title: (config.title ?? 'Device Health') as string,
        columns,
        sort: { by: sort.by as string, direction: sort.direction ?? 'asc' },
        devices: {
            include: devices.include.map((r, i) =>
                selector(r, deviceKeys, 'name', `devices.include[${i}]`),
            ),
            exclude: (devices.exclude ?? []).map((r, i) =>
                selector(r, deviceKeys, 'name', `devices.exclude[${i}]`),
            ),
        },
    };
}
