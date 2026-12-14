import type { Pattern, MatchedEntity, Column, States, Match } from '../types.ts';
// Bounded cache: editing a pattern must not retain an unbounded history.
export const globCache = new Map<string, RegExp>(),
    globCacheLimit = 512;
export const glob = (value: unknown, pattern: string): boolean => {
    if (typeof value !== 'string') {
        return false;
    }

    let regex = globCache.get(pattern);

    if (!regex) {
        const source = pattern.replace(/[\\^$.*+?()[\]{}|]/g, (char) => {
            if (char === '*') {
                return '.*';
            }

            if (char === '?') {
                return '.';
            }

            return '\\' + char;
        });

        regex = new RegExp('^' + source + '$', 'i');

        if (globCache.size >= globCacheLimit) {
            globCache.delete(globCache.keys().next().value!);
        }

        globCache.set(pattern, regex);
    }

    return regex.test(value);
};
export const matches = (values: unknown[], patterns: Pattern): boolean =>
    values.some((v) => (Array.isArray(patterns) ? patterns : [patterns]).some((p) => glob(v, p)));
export const patternOK = (x: unknown): x is Pattern =>
    (typeof x === 'string' && x.length > 0) ||
    (Array.isArray(x) && x.length > 0 && x.every((p) => typeof p === 'string' && p.length > 0));
export function resolve(
    entries: MatchedEntity[],
    col: Pick<Column, 'match'> & Partial<Pick<Column, 'match_mode'>>,
    states: States,
): Match {
    const multiple = col.match_mode === 'multiple',
        collected = new Map<string, MatchedEntity>();
    for (const rule of col.match) {
        const found = entries.filter((e) => {
            const a = states[e.entity_id]?.attributes ?? {};
            const fields: Record<string, unknown[]> = {
                entity: [e.entity_id],
                name: [e.name, e.original_name, a.friendly_name],
                domain: [e.entity_id.split('.')[0]],
                device_class: [a.device_class ?? e.device_class ?? e.original_device_class],
                category: [e.entity_category],
            };
            return Object.entries(rule).every(([k, v]) => matches(fields[k], v));
        });
        if (multiple) {
            for (const e of found) {
                if (!collected.has(e.entity_id)) {
                    collected.set(e.entity_id, e);
                }
            }
            continue;
        }
        if (found.length === 1) {
            return { id: found[0].entity_id };
        }
        if (found.length > 1) {
            return { ambiguous: found.map((e) => e.entity_id) };
        }
    }
    return multiple ? { entries: [...collected.values()] } : {};
}
