import type {
    HomeAssistant,
    DeviceRules,
    DeviceInfo,
    DeviceSelector,
    Metadata,
    MatchedEntity,
    EntityEntry,
} from '../types.ts';
import { deviceIntegrations } from './integration-metadata.ts';
import { matches } from '../core/matching.ts';
export function deviceInfo(
    hass: HomeAssistant,
    config: {
        devices: DeviceRules;
    },
    metadata?: Metadata | null,
): DeviceInfo[] {
    const byDevice = new Map<string, MatchedEntity[]>(),
        allByDevice = new Map<string, EntityEntry[]>();
    for (const [id, entry] of Object.entries(hass.entities)) {
        if (!entry.device_id) {
            continue;
        }
        if (!allByDevice.has(entry.device_id)) {
            allByDevice.set(entry.device_id, []);
        }
        allByDevice.get(entry.device_id)!.push(entry);
        if (entry.disabled_by) {
            continue;
        }
        if (!byDevice.has(entry.device_id)) {
            byDevice.set(entry.device_id, []);
        }
        byDevice.get(entry.device_id)!.push({ ...entry, entity_id: id });
    }
    const rows = [];
    for (const [id, device] of Object.entries(hass.devices)) {
        if (device.disabled_by) {
            continue;
        }
        const name = device.name_by_user || device.name || id;
        const area = hass.areas?.[device.area_id ?? '']?.name || '';
        const labels = (device.labels ?? []).flatMap((l) => [l, hass.labels?.[l]?.name]);
        const integrations = deviceIntegrations(hass, device, allByDevice.get(id) ?? [], metadata);
        const fields: Record<string, unknown[]> = {
            integration: integrations.flatMap((i) => [i.domain, i.name]),
            id: [id],
            name: [name],
            manufacturer: [device.manufacturer],
            model: [device.model, device.model_id],
            area: [area || null, device.area_id],
            label: labels,
        };
        const test = (rule: DeviceSelector) =>
            Object.entries(rule).every(([k, v]) => matches(fields[k], v));
        if (!config.devices.include.some(test) || config.devices.exclude.some(test)) {
            continue;
        }
        rows.push({
            id,
            name,
            area,
            manufacturer: device.manufacturer,
            model: device.model,
            integrations,
            entries: byDevice.get(id) ?? [],
        });
    }
    return rows;
}
