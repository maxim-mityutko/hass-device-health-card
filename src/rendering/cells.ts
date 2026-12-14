import { el, icon, ICONS } from './dom.ts';
import { primaryValue } from '../core/diagnostics.ts';
import type { Row, Column, Reading, Cell } from '../types.ts';
function renderReading(
    host: HTMLElement,
    parent: HTMLElement,
    r: Row,
    col: Column,
    c: Reading,
    showLabel = false,
) {
    if (showLabel && c.label) {
        const label = el('div', 'reading-label', c.label);
        label.title = c.label;
        parent.append(label);
    }
    const value = el(c.id ? 'button' : 'span', `value ${c.status}`);
    value.title = c.title;
    if (c.id) {
        (value as HTMLButtonElement).type = 'button';
        value.setAttribute(
            'aria-label',
            `${r.name}, ${col.name}${showLabel && c.label ? ' (' + c.label + ')' : ''}: ${c.text}`,
        );
        value.addEventListener('click', () =>
            host.dispatchEvent(
                new CustomEvent('hass-more-info', {
                    detail: { entityId: c.id },
                    bubbles: true,
                    composed: true,
                }),
            ),
        );
    }
    if (col.type === 'fault' && ICONS[c.status]) {
        value.append(icon(ICONS[c.status]!));
    }
    value.append(el('span', '', c.text));
    parent.append(value);
    if (c.bar !== undefined) {
        const bar = el('div', 'bar');
        bar.setAttribute('aria-hidden', 'true');
        const fill = el('div', `bar-fill ${c.status}`);
        fill.style.width = `${c.bar}%`;
        bar.append(fill);
        parent.append(bar);
    }
}
export function renderCell(
    host: HTMLElement,
    expandedCells: Set<string>,
    td: HTMLElement,
    r: Row,
    col: Column,
    cell: Cell,
) {
    const values = cell.values;
    if (values.length === 1) {
        renderReading(host, td, r, col, values[0]);
        return;
    }
    const reading = (parent: HTMLElement, v: Reading) => {
        const box = el('div', 'reading');
        renderReading(host, box, r, col, v, true);
        parent.append(box);
    };
    if (col.multi_layout === 'horizontal' || col.multi_layout === 'vertical') {
        const group = el(
            'div',
            `multi-values${col.multi_layout === 'vertical' ? ' vertical' : ''}`,
        );
        values.forEach((v) => reading(group, v));
        td.append(group);
        return;
    }
    const key = JSON.stringify([r.id, col.id]);
    const main = el('div', 'expandable-main');
    const primary = primaryValue(values, col);
    reading(main, primary);
    const toggle = el('button', 'expand-toggle');
    toggle.type = 'button';
    const details = el('div', 'expanded-readings');
    values.filter((v) => v !== primary).forEach((v) => reading(details, v));
    const sync = () => {
        const open = expandedCells.has(key);
        details.hidden = !open;
        details.style.display = open ? '' : 'none';
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute(
            'aria-label',
            `${open ? 'Hide' : 'Show'} ${values.length - 1} additional ${col.name} readings for ${r.name}`,
        );
        toggle.replaceChildren(
            el('span', '', `+${values.length - 1}`),
            icon(open ? 'mdi:chevron-up' : 'mdi:chevron-down'),
        );
    };
    toggle.addEventListener('click', () => {
        if (expandedCells.has(key)) {
            expandedCells.delete(key);
        } else {
            expandedCells.add(key);
        }
        sync();
    });
    sync();
    main.append(toggle);
    td.append(main, details);
}
