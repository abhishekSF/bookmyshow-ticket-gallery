@IsTest
private class HallCompareActionTest {
    @TestSetup
    static void seed() {
        insert new List<Auditorium__c>{
            new Auditorium__c(
                Name = 'Prasads Multiplex - Screen 6 (PCX)',
                Auditorium_Id__c = 'prasads-pcx',
                Venue_Name__c = 'Prasads Multiplex',
                Screen_Name__c = 'Screen 6 (PCX)',
                City__c = 'Hyderabad',
                Width_Ft_Primary__c = 98.6,
                Width_Ft_Competing__c = 101.6,
                Spec_Status__c = 'disputed',
                Projection_Tech__c = 'PCX, Dual 4K laser',
                Audio_System__c = 'Dolby Atmos',
                Source_Citation__c = 'bada-screen specs row 98.6 ft; later blurb 101.6 ft',
                Checked_At__c = '2026-11',
                Total_Visits__c = 26,
                ECEO_Approved_Hall__c = true
            ),
            new Auditorium__c(
                Name = 'AAA Cinemas - Screen 2',
                Auditorium_Id__c = 'aaa-epiq',
                Venue_Name__c = 'AAA Cinemas',
                Screen_Name__c = 'Screen 2',
                City__c = 'Hyderabad',
                Width_Ft_Primary__c = 30,
                Spec_Status__c = 'reported',
                Projection_Tech__c = 'EPIQ, LED',
                Audio_System__c = 'Dolby Atmos',
                Total_Visits__c = 5,
                ECEO_Approved_Hall__c = true
            )
        };
        Movie__c film = new Movie__c(Name = 'Dune: Part Three', Title_Id__c = 'dune-part-three', Total_Watches__c = 1);
        insert film;
        Auditorium__c pcx = [SELECT Id FROM Auditorium__c WHERE Auditorium_Id__c = 'prasads-pcx'];
        insert new Screening__c(
            Name = '2026-12-16 - Dune: Part Three',
            Screening_Id__c = '2026-12-16-dune-part-three-pcx-premiere',
            Movie__c = film.Id,
            Auditorium__c = pcx.Id,
            Watch_Date__c = '2026-12-16',
            Watch_Number__c = 1,
            Picture_Verdict__c = 'Massive scale',
            Sound_Verdict__c = 'Big-room scale'
        );
    }

    @IsTest
    static void showsBothPcxWidthsAndDoesNotCallItImax() {
        HallCompareAction.Request req = new HallCompareAction.Request();
        req.auditoriumIdsCsv = 'PCX, aaa-epiq';
        req.aspectRatio = 2.20;

        Test.startTest();
        List<HallCompareAction.Response> outputs = HallCompareAction.compareHalls(
            new List<HallCompareAction.Request>{ req }
        );
        Test.stopTest();

        HallCompareResponse card = outputs[0].comparison;
        System.assertEquals(2, card.halls.size());
        HallCompareItem pcx = card.halls[0];
        System.assertEquals('prasads-pcx', pcx.auditoriumId);
        System.assertEquals(98.6, pcx.widthFtPrimary);
        System.assertEquals(101.6, pcx.widthFtCompeting);
        System.assertEquals(true, pcx.isDisputed);
        System.assertEquals(true, pcx.notImax);
        System.assertEquals('Massive scale', pcx.latestPictureVerdict);
        System.assert(outputs[0].plainTextFallback.contains('98.6'));
        System.assert(outputs[0].plainTextFallback.contains('101.6'));
        System.assert(outputs[0].plainTextFallback.contains('not averaged'));
        System.assert(outputs[0].plainTextFallback.contains('not IMAX'));
        System.assert(!outputs[0].plainTextFallback.contains('100.1'));
        System.assertEquals(card.plainTextFallback, outputs[0].plainTextFallback);
    }

    @IsTest
    static void missingHallIsNamedAndEmptyInputIsRejected() {
        HallCompareAction.Request missing = new HallCompareAction.Request();
        missing.auditoriumIdsCsv = 'no-such-hall';
        HallCompareAction.Request blank = new HallCompareAction.Request();
        blank.auditoriumIdsCsv = '  ';

        List<HallCompareAction.Response> outputs = HallCompareAction.compareHalls(
            new List<HallCompareAction.Request>{ missing, blank }
        );
        System.assert(outputs[0].plainTextFallback.contains('no-such-hall'));
        System.assert(outputs[1].plainTextFallback.contains('Name up to three halls'));
    }
}
