import { LightningElement, api } from 'lwc';

export default class WatchRunCard extends LightningElement {
    @api value;

    get title() {
        return this.value?.title || 'Watch run';
    }

    get countLabel() {
        const count = this.value?.watchCount;
        return count == null ? '' : `${count} logged watches`;
    }

    get stops() {
        return (this.value?.stops || []).map((stop) => ({
            ...stop,
            key: stop.screeningId,
            hall: [stop.venueName, stop.screenName].filter(Boolean).join(' · '),
            line: stop.pictureVerdict || stop.soundVerdict || 'No verdict logged'
        }));
    }

    get fallback() {
        return this.value?.plainTextFallback || '';
    }
}
