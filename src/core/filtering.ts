import type { Filter, Row } from '../types.ts';
// Filters describe individual sensor findings, never overall device health.
export const predicates: Record<Filter, (r: Row) => boolean> = {
    all: () => true,
    issues: (r) =>
        r.cells.some((c) =>
            c.values.some((v) => ['critical', 'warning', 'unknown'].includes(v.status)),
        ),
    critical: (r) => r.cells.some((c) => c.values.some((v) => v.status === 'critical')),
    unknown: (r) => r.cells.some((c) => c.values.some((v) => v.status === 'unknown')),
};
export function matchesSearch(r: Row, query: string): boolean {
    return (
        !query ||
        [
            r.name,
            r.area,
            r.manufacturer,
            r.model,
            ...r.integrations.flatMap((i) => [i.domain, i.name]),
            ...r.cells.flatMap((c) => c.values.flatMap((v) => [v.id, v.label])),
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(query)
    );
}
