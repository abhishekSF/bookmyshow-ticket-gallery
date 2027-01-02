import { createElement } from 'lwc';
import WatchRunCard from 'c/watchRunCard';

describe('c-watch-run-card', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('renders the logged watches and does not add another', () => {
        const element = createElement('c-watch-run-card', { is: WatchRunCard });
        element.value = {
            title: 'Dune: Part Three',
            watchCount: 2,
            plainTextFallback: 'Dune: Part Three: 2 logged watches.',
            stops: [
                {
                    screeningId: '2026-12-16-dune-part-three-pcx-premiere',
                    watchNumber: 1,
                    watchDate: '2026-12-16',
                    venueName: 'Prasads Multiplex',
                    screenName: 'Screen 6 (PCX)',
                    formatAsShown: 'PCX Premiere (2D)',
                    rowZone: 'upper-rows',
                    evidenceStatus: 'confirmed',
                    pictureVerdict: 'Massive scale'
                },
                {
                    screeningId: '2026-12-17-dune-part-three',
                    watchNumber: 2,
                    watchDate: '2026-12-17',
                    venueName: 'Prasads Multiplex',
                    screenName: 'Screen 4',
                    formatAsShown: 'HDR By Barco',
                    rowZone: 'mid-rows',
                    evidenceStatus: 'confirmed'
                }
            ]
        };
        document.body.appendChild(element);

        const text = element.shadowRoot.textContent;
        expect(text).toContain('2 logged watches');
        expect(text).toContain('Watch 1');
        expect(text).toContain('Watch 2');
        expect(text).not.toContain('Watch 3');
    });
});
