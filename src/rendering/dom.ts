export function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    cls?: string,
    text?: string,
): HTMLElementTagNameMap[K];
export function el(tag: string, cls?: string, text?: string): HTMLElement;
export function el(tag: string, cls?: string, text?: string): HTMLElement {
    const node = document.createElement(tag);
    if (cls) {
        node.className = cls;
    }
    if (text !== undefined) {
        node.textContent = text;
    }
    return node;
}
export function icon(name: string) {
    const i = el('ha-icon');
    i.setAttribute('icon', name);
    i.setAttribute('aria-hidden', 'true');
    return i;
}
export const ICONS: Partial<Record<import('../types.ts').Status, string>> = {
    ok: 'mdi:check-circle-outline',
    critical: 'mdi:alert-circle',
    warning: 'mdi:alert-outline',
    unknown: 'mdi:help-circle-outline',
    neutral: 'mdi:minus-circle-outline',
};
