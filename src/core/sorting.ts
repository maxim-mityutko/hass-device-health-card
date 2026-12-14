import type { Row, Column, Sort } from '../types.ts';
// Mutate only the already-filtered array; callers retain the original registry order.
export function sortRows(rows: Row[], columns: Column[], sort: Sort): void {
    const selected = sort.by;
    const index = columns.findIndex((c) => c.id === selected);
    const key = (r: Row) => (selected === 'device' ? r.name : r.cells[index]?.sort);
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    rows.sort((a, b) => {
        const x = key(a),
            y = key(b);
        if (x == null || y == null) {
            return x == null && y == null ? a.name.localeCompare(b.name) : x == null ? 1 : -1;
        }
        const cmp =
            typeof x === 'number' && typeof y === 'number'
                ? x - y
                : collator.compare(String(x), String(y));
        return cmp * (sort.direction === 'desc' ? -1 : 1) || a.name.localeCompare(b.name);
    });
}
