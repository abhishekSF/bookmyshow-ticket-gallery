@IsTest
private class ScreeningCardActionTest {
    @TestSetup
    static void seed() {
        Movie__c film = new Movie__c(Name = 'Dune: Part Three', Title_Id__c = 'dune-part-three');
        insert film;
        Auditorium__c hall = new Auditorium__c(
            Name = 'ALLU Cinemas - Screen 1',
            Auditorium_Id__c = 'allu-dolby',
            Venue_Name__c = 'ALLU Cinemas',
            Screen_Name__c = 'Screen 1 (Dolby Cinema)'
        );
        insert hall;
        insert new Screening__c(
            Name = '2026-12-22 - Dune: Part Three',
            Screening_Id__c = '2026-12-22-dune-part-three',
            Movie__c = film.Id,
            Auditorium__c = hall.Id,
            Watch_Date__c = '2026-12-22',
            Watch_Number__c = 7,
            Format_As_Shown__c = 'Dolby Cinema 2D',
            Language__c = 'English',
            Row_Zone__c = 'mid-rows',
            Evidence_Status__c = 'confirmed',
            Picture_Verdict__c = 'Dolby Vision reference contrast',
            Sound_Verdict__c = 'Reference Dolby Atmos'
        );
    }

    @IsTest
    static void redrawsTheStubWithoutPrivateFields() {
        ScreeningCardAction.Request req = new ScreeningCardAction.Request();
        req.screeningId = '2026-12-22-dune-part-three';

        Test.startTest();
        List<ScreeningCardAction.Response> outputs = ScreeningCardAction.showCard(
            new List<ScreeningCardAction.Request>{ req }
        );
        Test.stopTest();

        ScreeningCardResponse card = outputs[0].screening;
        System.assertEquals(true, card.found);
        System.assertEquals('Dune: Part Three', card.title);
        System.assertEquals('mid-rows', card.rowZone);
        System.assertEquals('Reference Dolby Atmos', card.soundVerdict);
        String body = JSON.serialize(card).toLowerCase();
        System.assert(!body.contains('booking'), body);
        System.assert(!body.contains('seat'), body);
        System.assert(!body.contains('price'), body);
        System.assert(!body.contains('companion'), body);
    }

    @IsTest
    static void unknownIdIsNotInvented() {
        ScreeningCardAction.Request req = new ScreeningCardAction.Request();
        req.screeningId = '2026-12-17-avengers-doomsday-fdfs';
        List<ScreeningCardAction.Response> outputs = ScreeningCardAction.showCard(
            new List<ScreeningCardAction.Request>{ req }
        );
        System.assertEquals(false, outputs[0].screening.found);
        System.assert(outputs[0].plainTextFallback.contains('No screening'));
    }
}
