import type {
    HomeAssistant,
    DeviceEntry,
    EntityEntry,
    Metadata,
    MetadataRequest,
    MetadataOwner,
    ConfigEntry,
    Integration,
} from '../types.ts';
// Cache by connection and config-entry IDs, not registry object identity.
// Retain a confirmed mapping across reconnects only for the same entry set.
const integrationCache = new WeakMap<object, MetadataRequest>();
const registrySignatures = new WeakMap<object, string>();
const metadataTimeout = 5000,
    metadataRetryDelay = 5000;
export function configEntryIds(device: DeviceEntry): string[] {
    return [
        ...new Set(
            [
                ...(device.config_entries ?? []),
                device.config_entry_id,
                device.primary_config_entry,
            ].filter((id): id is string => Boolean(id)),
        ),
    ];
}
export function registrySignature(devices: HomeAssistant['devices']) {
    if (!registrySignatures.has(devices)) {
        registrySignatures.set(
            devices,
            JSON.stringify([...new Set(Object.values(devices).flatMap(configEntryIds))].sort()),
        );
    }
    return registrySignatures.get(devices);
}
export function integrationMetadata(hass: HomeAssistant): MetadataRequest | null {
    if (!hass?.devices || typeof hass.callWS !== 'function') {
        return null;
    }
    const key = hass.connection || hass.devices,
        signature = registrySignature(hass.devices);
    let cached = integrationCache.get(key);
    if (
        !cached ||
        cached.signature !== signature ||
        (cached.result?.failed && Date.now() >= cached.retryAfter)
    ) {
        const pending: MetadataRequest = {
            signature,
            result: null,
            promise: null,
            retryAfter: Infinity,
        };
        cached = pending;
        let timer: ReturnType<typeof setTimeout>;
        const timeout = new Promise<never>((_, reject) => {
            timer = setTimeout(
                () => reject(new Error('Integration metadata request timed out')),
                metadataTimeout,
            );
        });
        cached.promise = Promise.race([
            Promise.resolve().then(() => hass.callWS!({ type: 'config_entries/get' })),
            timeout,
        ])
            .then((entries) => ({
                entries: new Map(entries.map((e) => [e.entry_id, e])),
                failed: false,
            }))
            .catch(() => ({ entries: new Map<string, ConfigEntry>(), failed: true }))
            .then((result) => {
                clearTimeout(timer);
                pending.result = result;
                pending.retryAfter = Date.now() + metadataRetryDelay;
                return result;
            });
        integrationCache.set(key, cached);
    }
    return cached;
}
export function usableMetadata(
    owner: MetadataOwner,
    request: MetadataRequest | null | undefined,
): Metadata | null | undefined {
    if (request?.result && !request.result.failed) {
        owner._confirmedMetadata = { signature: request.signature, result: request.result };
        return request.result;
    }
    if (request && owner._confirmedMetadata?.signature === request.signature) {
        return owner._confirmedMetadata!.result;
    }
    return request?.result;
}
export function integrationName(hass: HomeAssistant, domain: string): string {
    const label = hass.localize?.(`component.${domain}.title`);
    return label && label !== `component.${domain}.title`
        ? label
        : (
              {
                  shelly: 'Shelly',
                  tplink_omada: 'TP-Link Omada',
                  mqtt: 'MQTT',
                  esphome: 'ESPHome',
              } as Record<string, string>
          )[domain] || domain;
}
export function deviceIntegrations(
    hass: HomeAssistant,
    device: DeviceEntry,
    entries: EntityEntry[],
    metadata?: Metadata | null,
): Integration[] {
    const ids = configEntryIds(device);
    const domains = new Set<string>();
    for (const id of ids) {
        const entry = metadata?.entries.get(id);
        if (entry?.domain) {
            domains.add(entry.domain);
        }
    }
    // Entity platform is an authoritative fallback when exposed by the frontend.
    for (const entry of entries) {
        if (entry.platform) {
            domains.add(entry.platform);
        }
    }
    return [...domains].sort().map((domain) => ({ domain, name: integrationName(hass, domain) }));
}
