import { LightningElement, api } from 'lwc';

export default class HallCompareCard extends LightningElement {
    @api value;

    get title() {
        return this.value?.comparisonTitle || 'Hall comparison';
    }

    get aspectLabel() {
        return this.value?.aspectRatioLabel || '2.20:1';
    }

    get fallback() {
        return this.value?.plainTextFallback || '';
    }

    get halls() {
        return (this.value?.halls || []).map((hall) => {
            const primary = hall.widthFtPrimary;
            const competing = hall.widthFtCompeting;
            const pct = hall.scalePercent > 0 ? Math.max(8, Math.min(100, hall.scalePercent)) : 0;
            let widthDisplay = 'Width not published';
            if (primary != null && competing != null) {
                widthDisplay = `${primary} ft and ${competing} ft`;
            } else if (primary != null) {
                widthDisplay = `${primary} ft`;
            }
            return {
                ...hall,
                key: hall.auditoriumId,
                widthDisplay,
                disputedNote: competing != null ? 'Sources disagree. Not averaged.' : '',
                imaxNote: hall.notImax ? 'PCX, not IMAX' : '',
                barStyle: `width: ${pct}%;`,
                hasBar: pct > 0,
                activeLabel:
                    primary != null && hall.activeHeightFt != null
                        ? `${primary} × ${hall.activeHeightFt} ft image at ${this.aspectLabel}`
                        : ''
            };
        });
    }
}
