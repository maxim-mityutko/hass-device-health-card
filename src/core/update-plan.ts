import type {
    DeviceInfo,
    Column,
    States,
    DevicePlan,
    MatchedEntity,
    CellPlan,
    HomeAssistant,
} from '../types.ts';
import { resolve } from './matching.ts';
import { evaluateCell } from './diagnostics.ts';
export function makePlan(device: DeviceInfo, columns: Column[], states: States): DevicePlan {
    const dynamic = columns.map((c) =>
        c.match.some((r) => r.name !== undefined || r.device_class !== undefined),
    );
    const { entries, ...info } = device;
    return {
        device,
        info,
        dynamic,
        attrs: dynamic.some(Boolean) ? selectorAttributes(entries, states) : null,
        cells: columns.map((c) => makeCellPlan(entries, c, states)),
        row: null,
    };
}
function selectorAttributes(entries: MatchedEntity[], states: States) {
    return entries.flatMap((e) => {
        const a = states[e.entity_id]?.attributes;
        return [a?.friendly_name, a?.device_class];
    });
}
export function sameRefs(a: unknown[], b: unknown[]) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
}
function selectorAttributesChanged(
    entries: MatchedEntity[],
    states: States,
    previous: (string | undefined)[],
) {
    for (let i = 0; i < entries.length; i++) {
        const a = states[entries[i].entity_id]?.attributes;
        if (a?.friendly_name !== previous[2 * i] || a?.device_class !== previous[2 * i + 1]) {
            return true;
        }
    }
    return false;
}
function makeCellPlan(entries: MatchedEntity[], col: Column, states: States): CellPlan {
    const match = resolve(entries, col, states);
    const ids = match.entries?.map((e) => e.entity_id) ?? (match.id ? [match.id] : []);
    return { match, ids, refs: null, value: null };
}
export function updatePlan(
    plan: DevicePlan,
    columns: Column[],
    hass: HomeAssistant,
    formatChanged: boolean,
) {
    const states = hass.states;
    let rematch = false;
    if (plan.attrs) {
        rematch = selectorAttributesChanged(plan.device.entries, states, plan.attrs);
        if (rematch) {
            plan.attrs = selectorAttributes(plan.device.entries, states);
        }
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
        if (
            cell.refs &&
            !(formatChanged && col.type === 'value') &&
            cell.ids.every((id, j) => states[id] === cell.refs![j])
        ) {
            continue;
        }
        cell.refs = cell.ids.map((id) => states[id]);
        const value = evaluateCell(plan.device.entries, col, hass, cell.match);
        // A timestamp-only update may replace a state object without changing its display.
        if (!cell.value || JSON.stringify(cell.value) !== JSON.stringify(value)) {
            cell.value = value;
            changed = true;
        }
    }
    if (changed) {
        plan.row = { ...plan.info, cells: plan.cells.map((c) => c.value!) };
    }
    return changed;
}
