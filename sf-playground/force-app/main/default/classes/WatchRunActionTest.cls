@IsTest
private class WatchRunActionTest {
    @TestSetup
    static void seed() {
        Movie__c film = new Movie__c(
            Name = 'Dune: Part Three',
            Title_Id__c = 'dune-part-three',
            Total_Watches__c = 2,
            ECEO_Approved__c = true
        );
        insert film;
        Auditorium__c hall = new Auditorium__c(
            Name = 'Prasads Multiplex - Screen 6 (PCX)',
            Auditorium_Id__c = 'prasads-pcx',
            Venue_Name__c = 'Prasads Multiplex',
            Screen_Name__c = 'Screen 6 (PCX)'
        );
        insert hall;
        insert new List<Screening__c>{
            new Screening__c(
                Name = '2026-12-17 - Dune: Part Three',
                Screening_Id__c = '2026-12-17-dune-part-three',
                Movie__c = film.Id,
                Auditorium__c = hall.Id,
                Watch_Date__c = '2026-12-17',
                Watch_Number__c = 2,
                Format_As_Shown__c = 'HDR By Barco',
                Row_Zone__c = 'mid-rows',
                Evidence_Status__c = 'confirmed'
            ),
            new Screening__c(
                Name = '2026-12-16 - Dune: Part Three',
                Screening_Id__c = '2026-12-16-dune-part-three-pcx-premiere',
                Movie__c = film.Id,
                Auditorium__c = hall.Id,
                Watch_Date__c = '2026-12-16',
                Watch_Number__c = 1,
                Format_As_Shown__c = 'PCX Premiere (2D)',
                Row_Zone__c = 'upper-rows',
                Picture_Verdict__c = 'Massive scale',
                Evidence_Status__c = 'confirmed'
            )
        };
    }

    @IsTest
    static void returnsWatchesInOrderAndDoesNotInventAThird() {
        WatchRunAction.Request req = new WatchRunAction.Request();
        req.film = 'Dune: Part Three';

        Test.startTest();
        List<WatchRunAction.Response> outputs = WatchRunAction.showRun(
            new List<WatchRunAction.Request>{ req }
        );
        Test.stopTest();

        WatchRunResponse run = outputs[0].watchRun;
        System.assertEquals(2, run.watchCount);
        System.assertEquals(1, run.stops[0].watchNumber);
        System.assertEquals(2, run.stops[1].watchNumber);
        System.assertEquals('2026-12-16-dune-part-three-pcx-premiere', run.stops[0].screeningId);
        System.assert(outputs[0].plainTextFallback.contains('2 logged watches'));
        System.assert(!outputs[0].plainTextFallback.contains('Watch 3'));
    }

    @IsTest
    static void unknownFilmSaysSo() {
        WatchRunAction.Request req = new WatchRunAction.Request();
        req.film = 'not-a-film';
        List<WatchRunAction.Response> outputs = WatchRunAction.showRun(
            new List<WatchRunAction.Request>{ req }
        );
        System.assertEquals(0, outputs[0].watchRun.stops.size());
        System.assert(outputs[0].plainTextFallback.contains('No film'));
    }
}
