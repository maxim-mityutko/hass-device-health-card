import { el } from '../rendering/dom.ts';
export function button(text: string, action: () => void, cls = '', disabled = false) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', action);
    return b;
}
export function field(label: string, control: HTMLElement) {
    const wrap = el('label', 'field');
    wrap.append(el('span', '', label), control);
    return wrap;
}
export function input(
    label: string,
    value: unknown,
    change: (value: string) => void,
    type?: 'text',
): HTMLLabelElement;
export function input(
    label: string,
    value: unknown,
    change: (value: number | null) => void,
    type: 'number',
): HTMLLabelElement;
export function input(
    label: string,
    value: unknown,
    change: ((value: string) => void) | ((value: number | null) => void),
    type = 'text',
) {
    const i = el('input');
    i.type = type;
    i.value = (value ?? '') as string;
    if (type === 'number') {
        i.step = 'any';
    }
    i.addEventListener('change', () =>
        type === 'number'
            ? (change as (v: number | null) => void)(i.value === '' ? null : Number(i.value))
            : (change as (v: string) => void)(i.value),
    );
    return field(label, i);
}
export function select<T extends string>(
    label: string,
    value: T | undefined,
    options: [T, string][],
    change: (value: T) => void,
) {
    const s = el('select');
    s.setAttribute('aria-label', label);
    setOptions(s, options, value);
    s.addEventListener('change', () => change(s.value as T));
    return field(label, s);
}
export function setOptions(
    s: HTMLSelectElement,
    options: [string, string][],
    value: string | undefined,
) {
    s.replaceChildren(
        ...options.map(([v, name]) => {
            const o = el('option', '', name);
            o.value = v;
            return o;
        }),
    );
    s.value = value ?? '';
}
export function check(label: string, value: boolean, change: (value: boolean) => void) {
    const l = el('label', 'check');
    const i = el('input');
    i.type = 'checkbox';
    i.checked = !!value;
    i.addEventListener('change', () => change(i.checked));
    l.append(i, el('span', '', label));
    return l;
}
