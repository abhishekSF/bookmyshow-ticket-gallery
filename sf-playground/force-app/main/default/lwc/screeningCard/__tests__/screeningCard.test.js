import { createElement } from 'lwc';
import ScreeningCard from 'c/screeningCard';

describe('c-screening-card', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('redraws the stub and does not show a seat or booking id', () => {
        const element = createElement('c-screening-card', { is: ScreeningCard });
        element.value = {
            found: true,
            title: 'Dune: Part Three',
            watchDate: '2026-12-22',
            watchNumber: 7,
            venueName: 'ALLU Cinemas',
            screenName: 'Screen 1 (Dolby Cinema)',
            formatAsShown: 'Dolby Cinema 2D',
            language: 'English',
            rowZone: 'mid-rows',
            evidenceStatus: 'confirmed',
            pictureVerdict: 'Dolby Vision reference contrast',
            soundVerdict: 'Reference Dolby Atmos',
            plainTextFallback: 'Dune: Part Three, 2026-12-22, ALLU Cinemas.'
        };
        document.body.appendChild(element);

        const text = element.shadowRoot.textContent.toLowerCase();
        expect(text).toContain('dune: part three');
        expect(text).toContain('mid-rows');
        expect(text).not.toContain('booking');
        expect(text).not.toContain('seat');
    });
});
