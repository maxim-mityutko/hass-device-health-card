import { TAG } from './constants.ts';
import { DeviceHealthCard } from './device-health-card.ts';
import { DeviceHealthCardEditor } from './device-health-card-editor.ts';
if (!customElements.get(TAG)) {
    customElements.define('device-health-card-editor', DeviceHealthCardEditor);
    customElements.define(TAG, DeviceHealthCard);
    const host = window as Window & {
        customCards?: {
            type: string;
            name: string;
            description: string;
            preview: boolean;
        }[];
    };
    host.customCards = host.customCards || [];
    host.customCards.push({
        type: TAG,
        name: 'Device Health Card',
        description:
            'Device-centric diagnostic table with configurable sensor columns, wildcard discovery and a visual editor.',
        preview: true,
    });
}
