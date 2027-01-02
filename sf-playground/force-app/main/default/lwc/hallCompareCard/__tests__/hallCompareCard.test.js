import { createElement } from 'lwc';
import HallCompareCard from 'c/hallCompareCard';

describe('c-hall-compare-card', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows both PCX widths and does not average them', () => {
        const element = createElement('c-hall-compare-card', { is: HallCompareCard });
        element.value = {
            comparisonTitle: 'PCX',
            aspectRatioLabel: '2.20:1',
            plainTextFallback: '98.6 ft and 101.6 ft (sources disagree; not averaged). PCX, not IMAX',
            halls: [
                {
                    auditoriumId: 'prasads-pcx',
                    venueName: 'Prasads Multiplex',
                    screenName: 'Screen 6 (PCX)',
                    widthFtPrimary: 98.6,
                    widthFtCompeting: 101.6,
                    activeHeightFt: 44.8,
                    scalePercent: 100,
                    notImax: true,
                    sourceCitation: 'bada-screen',
                    checkedAt: '2026-11'
                }
            ]
        };
        document.body.appendChild(element);

        const text = element.shadowRoot.textContent;
        expect(text).toContain('98.6 ft and 101.6 ft');
        expect(text).toContain('Not averaged');
        expect(text).toContain('PCX, not IMAX');
        expect(text).not.toContain('100.1');
    });
});
