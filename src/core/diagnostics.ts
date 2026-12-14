import type { Match, Column, HomeAssistant, Reading, MatchedEntity, Cell } from '../types.ts';
import { resolve } from './matching.ts';
const unavailable = new Set(['unavailable', 'unknown']);
export function evaluate(match: Match, col: Column, hass: HomeAssistant): Reading {
    if (match.ambiguous) {
        return {
            status: 'unknown',
            text: 'Ambiguous',
            title: `Multiple matches: ${match.ambiguous.join(', ')}`,
            sort: null,
        };
    }
    if (!match.id) {
        return {
            status: col.required ? 'unknown' : 'missing',
            text: col.required ? 'Missing' : '—',
            title: col.required ? 'Required entity not found' : 'No matching entity',
            sort: null,
        };
    }
    const id = match.id,
        s = hass.states[id];
    if (!s || unavailable.has(s.state)) {
        return {
            id,
            status: 'unknown',
            text: s?.state === 'unknown' ? 'Unknown' : 'Unavailable',
            title: id,
            sort: null,
        };
    }
    if (col.type === 'fault') {
        if (!['on', 'off'].includes(s.state)) {
            return {
                id,
                status: 'unknown',
                text: 'Invalid state',
                title: `${id}: ${s.state}`,
                sort: null,
            };
        }
        const alert = s.state === col.alert_state;
        return {
            id,
            status: alert ? 'critical' : 'ok',
            text: alert ? 'Fault' : 'OK',
            title: `${id}: ${s.state}`,
            sort: alert ? 1 : 0,
        };
    }
    if (col.type === 'number') {
        const n = typeof s.state === 'string' && s.state.trim() !== '' ? Number(s.state) : NaN;
        if (!Number.isFinite(n)) {
            return {
                id,
                status: 'unknown',
                text: 'Invalid value',
                title: `${id}: ${s.state}`,
                sort: null,
            };
        }
        const t = col.thresholds;
        const status = !t
            ? 'neutral'
            : n >= t.critical
              ? 'critical'
              : n >= t.warning
                ? 'warning'
                : 'ok';
        const value = col.decimals === undefined ? String(n) : n.toFixed(col.decimals);
        const text = `${value}${s.attributes?.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''}`;
        const bar = col.bar
            ? Math.min(100, Math.max(0, (100 * (n - col.bar.min)) / (col.bar.max - col.bar.min)))
            : undefined;
        return { id, status, text, title: id, sort: n, bar };
    }
    return {
        id,
        status: 'neutral',
        text:
            hass.formatEntityState?.(s) ??
            `${s.state}${s.attributes?.unit_of_measurement ? ' ' + s.attributes.unit_of_measurement : ''}`,
        title: id,
        sort: s.state,
    };
}
// A column is a collection of independently evaluated readings, even in single mode.
const severity = { critical: 4, warning: 3, unknown: 2, ok: 1, neutral: 1, missing: 0 };
export function evaluateCell(
    entries: MatchedEntity[],
    col: Column,
    hass: HomeAssistant,
    match: Match = resolve(entries, col, hass.states),
): Cell {
    if (!match.entries?.length) {
        const value = evaluate(match, col, hass);
        return { values: [value], sort: value.sort };
    }
    const values: Reading[] = match.entries.map((e) => ({
        ...evaluate({ id: e.entity_id }, col, hass),
        label:
            e.name ||
            e.original_name ||
            hass.states[e.entity_id]?.attributes?.friendly_name ||
            e.entity_id,
    }));
    const counts = new Map<string, number>();
    for (const v of values) {
        counts.set(v.label!, (counts.get(v.label!) || 0) + 1);
    }
    for (const v of values) {
        if (counts.get(v.label!)! > 1) {
            v.label = v.id;
        }
    }
    const valid = values.map((v) => v.sort).filter((v) => v != null);
    // Numeric/fault columns sort by the maximum valid value; text uses the first valid match.
    const sort = valid.length
        ? col.type === 'value'
            ? valid[0]
            : valid.reduce((a, b) => Math.max(a as number, b as number))
        : null;
    return { values, sort };
}
// State-dependent selectors must consider even currently unmatched candidates.
// HA replaces state objects on updates; registry changes invalidate the whole plan.
export function primaryValue(values: Reading[], col: Pick<Column, 'type'>): Reading {
    return values.reduce((a, b) =>
        severity[b.status] > severity[a.status] ||
        (severity[b.status] === severity[a.status] &&
            col.type === 'number' &&
            b.sort != null &&
            (a.sort == null || b.sort > a.sort))
            ? b
            : a,
    );
}
