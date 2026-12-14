import type { DraftColumn, Filter, DeviceKey, EntityKey } from './types.ts';
export const TAG = 'device-health-card';
export const isObject = (x: unknown): x is Record<string, unknown> =>
    x !== null && typeof x === 'object' && !Array.isArray(x);
export const DEFAULT_COLUMNS: DraftColumn[] = [
    { name: 'Temperature', entity: 'sensor.*_device_temperature', type: 'number' },
    { name: 'Overheating', entity: 'binary_sensor.*_overheating', type: 'fault' },
    { name: 'Overpowering', entity: 'binary_sensor.*_overpowering', type: 'fault' },
    { name: 'Overvoltage', entity: 'binary_sensor.*_overvoltage', type: 'fault' },
    { name: 'Overcurrent', entity: 'binary_sensor.*_overcurrent', type: 'fault' },
];
export const filterOptions: [Filter, string][] = [
    ['all', 'None'],
    ['issues', 'Issues'],
    ['critical', 'Critical'],
    ['unknown', 'Unknown'],
];
export const deviceKeys: DeviceKey[] = [
    'id',
    'name',
    'manufacturer',
    'model',
    'area',
    'label',
    'integration',
];
export const entityKeys: EntityKey[] = ['entity', 'name', 'device_class', 'domain', 'category'];
