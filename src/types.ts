export type Pattern = string | string[];
export type DeviceKey = 'id' | 'name' | 'manufacturer' | 'model' | 'area' | 'label' | 'integration';
export type EntityKey = 'entity' | 'name' | 'device_class' | 'domain' | 'category';
export type Selector<K extends string = string> = Partial<Record<K, Pattern>>;
export type DeviceSelector = Selector<DeviceKey>;
export type EntitySelector = Selector<EntityKey>;
export type Filter = 'all' | 'issues' | 'critical' | 'unknown';
export type ColumnType = 'value' | 'number' | 'fault';
export type MatchMode = 'single' | 'multiple';
export type MultiLayout = 'horizontal' | 'vertical' | 'expandable';
export type Status = 'ok' | 'warning' | 'critical' | 'unknown' | 'neutral' | 'missing';
export type Sort = {
    by: string;
    direction: 'asc' | 'desc';
};
export interface Visibility {
    show_header: boolean;
    show_summary: boolean;
    show_search: boolean;
    show_filters: boolean;
}
export interface Column {
    id: string;
    name: string;
    type: ColumnType;
    match: EntitySelector[];
    match_mode: MatchMode;
    multi_layout: MultiLayout;
    required: boolean;
    alert_state: 'on' | 'off';
    decimals?: number;
    thresholds?: {
        warning: number;
        critical: number;
    };
    bar?: {
        min: number;
        max: number;
    };
}
export interface DeviceRules {
    include: DeviceSelector[];
    exclude: DeviceSelector[];
}
export interface CardConfig extends Visibility {
    title: string;
    devices: DeviceRules;
    columns: Column[];
    sort: Sort;
    default_filter: Filter;
}
// Editable drafts can contain incomplete selectors or thresholds until validation succeeds.
export interface DraftColumn extends Omit<Partial<Column>, 'match' | 'thresholds' | 'bar'> {
    match?: (EntitySelector | string)[];
    entity?: Pattern;
    device_class?: Pattern;
    domain?: Pattern;
    category?: Pattern;
    thresholds?: {
        warning: number | null;
        critical: number | null;
    };
    bar?: {
        min: number | null;
        max: number | null;
    };
}
export interface DraftConfig extends Partial<Visibility> {
    title?: string;
    devices: {
        include: (DeviceSelector | string)[];
        exclude?: (DeviceSelector | string)[];
    };
    columns: DraftColumn[];
    sort?: Partial<Sort>;
    default_filter?: Filter;
    show_controls?: boolean;
    show_status?: boolean;
}
export interface DeviceEntry {
    name?: string | null;
    name_by_user?: string | null;
    manufacturer?: string | null;
    model?: string | null;
    model_id?: string | null;
    area_id?: string | null;
    labels?: string[];
    disabled_by?: string | null;
    config_entries?: string[];
    config_entry_id?: string | null;
    primary_config_entry?: string | null;
}
export interface EntityEntry {
    entity_id?: string;
    device_id?: string | null;
    name?: string | null;
    original_name?: string | null;
    device_class?: string | null;
    original_device_class?: string | null;
    entity_category?: string | null;
    platform?: string;
    disabled_by?: string | null;
}
export interface MatchedEntity extends EntityEntry {
    entity_id: string;
}
export interface EntityState {
    state: string;
    attributes?: {
        friendly_name?: string;
        device_class?: string;
        unit_of_measurement?: string;
        [key: string]: unknown;
    };
}
export type States = Record<string, EntityState | undefined>;
export interface ConfigEntry {
    entry_id: string;
    domain: string;
}
export interface HomeAssistant {
    devices: Record<string, DeviceEntry>;
    entities: Record<string, EntityEntry>;
    states: States;
    areas?: Record<
        string,
        {
            name: string;
        }
    >;
    labels?: Record<
        string,
        {
            name: string;
        }
    >;
    connection?: object;
    callWS?: (message: { type: 'config_entries/get' }) => Promise<ConfigEntry[]>;
    localize?: (key: string) => string | undefined;
    formatEntityState?: (state: EntityState) => string;
    language?: string;
    locale?: unknown;
    config?: {
        unit_system?: unknown;
    };
}
export interface Integration {
    domain: string;
    name: string;
}
export interface DeviceInfo {
    id: string;
    name: string;
    area: string;
    manufacturer?: string | null;
    model?: string | null;
    integrations: Integration[];
    entries: MatchedEntity[];
}
export type RowInfo = Omit<DeviceInfo, 'entries'>;
export interface Metadata {
    entries: Map<string, ConfigEntry>;
    failed: boolean;
}
export interface MetadataRequest {
    signature: string | undefined;
    result: Metadata | null;
    promise: Promise<Metadata> | null;
    retryAfter: number;
}
export interface MetadataOwner {
    _confirmedMetadata?: {
        signature: string | undefined;
        result: Metadata;
    };
}
export interface Match {
    id?: string;
    ambiguous?: string[];
    entries?: MatchedEntity[];
}
export interface Reading {
    id?: string;
    status: Status;
    text: string;
    title: string;
    sort: string | number | null;
    bar?: number;
    label?: string;
}
export interface Cell {
    values: Reading[];
    sort: Reading['sort'];
}
export interface Row extends RowInfo {
    cells: Cell[];
}
export interface CellPlan {
    match: Match;
    ids: string[];
    refs: (EntityState | undefined)[] | null;
    value: Cell | null;
}
export interface DevicePlan {
    device: DeviceInfo;
    info: RowInfo;
    dynamic: boolean[];
    attrs: (string | undefined)[] | null;
    cells: CellPlan[];
    row: Row | null;
}
export interface PickerOption<T> {
    value: T;
    name: string;
    details?: string;
    search: string;
}
