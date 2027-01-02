@IsTest
private class TalkiesLogTest {
    @IsTest
    static void resolvesNamesAndKeepsBothWidths() {
        System.assertEquals('prasads-pcx', TalkiesLog.resolveHall('PCX'));
        System.assertEquals('devi-70mm', TalkiesLog.resolveHall('Devi 70MM'));
        System.assertEquals('dune-part-three', TalkiesLog.titleIdFor('Dune: Part Three'));
        String widths = TalkiesLog.widthText(98.6, 101.6);
        System.assert(widths.contains('98.6'), widths);
        System.assert(widths.contains('101.6'), widths);
        System.assert(widths.contains('not averaged'), widths);
        System.assert(!widths.contains('100.1'), widths);
        System.assertEquals(3, TalkiesLog.hallIds('prasads-pcx, aaa-epiq, allu-dolby, devi-70mm', 3).size());
    }
}
