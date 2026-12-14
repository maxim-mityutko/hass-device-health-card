import { el } from '../rendering/dom.ts';
import { button, field } from './controls.ts';
import type { PickerOption } from '../types.ts';
export function picker<T>(
    labelText: string,
    placeholder: string,
    choices: () => PickerOption<T>[],
    onPick: (value: T) => void,
    emptyText: string,
) {
    const picker = el('div', 'picker'),
        input = el('input');
    input.type = 'search';
    input.placeholder = placeholder;
    const label = field(labelText, input);
    const popup = el('div', 'picker-popup');
    popup.hidden = true;
    const heading = el('div', 'picker-heading');
    heading.setAttribute('role', 'status');
    const results = el('div', 'picker-results');
    popup.append(heading, results);
    const hide = () => {
        popup.hidden = true;
    };
    const render = () => {
        const q = input.value.trim().toLowerCase();
        results.replaceChildren();
        popup.hidden = false;
        const matches = choices().filter((item) => item.search.toLowerCase().includes(q));
        heading.textContent =
            matches.length > 30
                ? `Showing 30 of ${matches.length} matches — type to narrow`
                : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`;
        for (const item of matches.slice(0, 30)) {
            const resultButton = button('', () => onPick(item.value));
            resultButton.append(el('span', 'result-name', item.name));
            if (item.details) {
                resultButton.append(el('span', 'hint', item.details));
            }
            results.append(resultButton);
        }
        if (!matches.length) {
            results.append(el('p', 'hint', emptyText));
        }
    };
    input.addEventListener('focus', render);
    input.addEventListener('input', render);
    input.addEventListener('click', () => {
        if (popup.hidden) {
            render();
        }
    });
    picker.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            input.focus();
            hide();
        }
    });
    picker.addEventListener('focusout', (e) => {
        if (!picker.contains(e.relatedTarget as Node | null)) {
            hide();
        }
    });
    picker.append(label, popup);
    return picker;
}
