import { LightningElement, api } from 'lwc';

export default class ScreeningCard extends LightningElement {
    @api value;

    get found() {
        return this.value?.found === true;
    }

    get title() {
        return this.value?.title || 'Screening';
    }

    get hall() {
        return [this.value?.venueName, this.value?.screenName].filter(Boolean).join(' · ');
    }

    get fallback() {
        return this.value?.plainTextFallback || '';
    }
}
