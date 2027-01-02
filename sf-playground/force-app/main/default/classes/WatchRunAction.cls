/**
 * One film's visits in watch order. Does not invent a visit that is not in the log.
 */
global with sharing class WatchRunAction {
    @JsonAccess(serializable='always' deserializable='always')
    global class Request {
        @InvocableVariable(required=true label='Film' description='Title id or film name, for example dune-part-three')
        global String film;
    }

    @JsonAccess(serializable='always' deserializable='always')
    global class Response {
        @InvocableVariable(label='Watch run')
        global WatchRunResponse watchRun;
        @InvocableVariable(label='Plain text')
        global String plainTextFallback;
    }

    @InvocableMethod(
        label='Show watch run'
        description='Returns one film\'s logged visits in watch order, with hall, format, row zone and separate picture and sound verdicts.'
    )
    global static List<Response> showRun(List<Request> requests) {
        List<Response> outputs = new List<Response>();
        for (Request req : requests) {
            outputs.add(build(req));
        }
        return outputs;
    }

    private static Response build(Request req) {
        WatchRunResponse card = new WatchRunResponse();
        card.stops = new List<WatchRunStop>();
        String titleId = TalkiesLog.titleIdFor(req == null ? null : req.film);
        if (String.isBlank(titleId)) {
            card.plainTextFallback = 'Name a film, for example Dune: Part Three.';
            return wrap(card);
        }

        List<Movie__c> movies;
        try {
            movies = [
                SELECT Title_Id__c, Name, Total_Watches__c
                FROM Movie__c
                WHERE Title_Id__c = :titleId
                WITH USER_MODE
                LIMIT 1
            ];
        } catch (QueryException ex) {
            card.plainTextFallback = 'The running user cannot read the film records.';
            return wrap(card);
        }
        if (movies.isEmpty()) {
            card.plainTextFallback = 'No film in the log matches ' + req.film + '.';
            return wrap(card);
        }

        card.titleId = movies[0].Title_Id__c;
        card.title = movies[0].Name;
        List<Screening__c> rows;
        try {
            rows = [
                SELECT Screening_Id__c, Watch_Date__c, Watch_Number__c, Format_As_Shown__c,
                       Row_Zone__c, Picture_Verdict__c, Sound_Verdict__c, Evidence_Status__c,
                       Auditorium__r.Venue_Name__c, Auditorium__r.Screen_Name__c
                FROM Screening__c
                WHERE Movie__r.Title_Id__c = :titleId
                WITH USER_MODE
                ORDER BY Watch_Number__c ASC
            ];
        } catch (QueryException ex) {
            card.plainTextFallback = 'The running user cannot read the screening records.';
            return wrap(card);
        }

        List<String> lines = new List<String>();
        for (Screening__c row : rows) {
            WatchRunStop stop = new WatchRunStop();
            stop.watchNumber = row.Watch_Number__c == null ? null : Integer.valueOf(row.Watch_Number__c);
            stop.screeningId = row.Screening_Id__c;
            stop.watchDate = row.Watch_Date__c;
            stop.formatAsShown = row.Format_As_Shown__c;
            stop.rowZone = row.Row_Zone__c;
            stop.pictureVerdict = row.Picture_Verdict__c;
            stop.soundVerdict = row.Sound_Verdict__c;
            stop.evidenceStatus = row.Evidence_Status__c;
            if (row.Auditorium__r != null) {
                stop.venueName = row.Auditorium__r.Venue_Name__c;
                stop.screenName = row.Auditorium__r.Screen_Name__c;
            } else {
                stop.venueName = 'Auditorium unknown';
                stop.screenName = '';
            }
            card.stops.add(stop);
            String verdict = String.isNotBlank(row.Picture_Verdict__c)
                ? row.Picture_Verdict__c
                : (String.isNotBlank(row.Sound_Verdict__c) ? row.Sound_Verdict__c : 'No verdict logged');
            lines.add(
                'Watch ' + String.valueOf(stop.watchNumber) + ', ' + stop.watchDate + ', ' +
                stop.venueName + ' ' + stop.screenName + ': ' + verdict
            );
        }
        card.watchCount = card.stops.size();
        card.plainTextFallback = card.title + ': ' + String.valueOf(card.watchCount) +
            ' logged watches. ' + String.join(lines, ' | ');
        return wrap(card);
    }

    private static Response wrap(WatchRunResponse card) {
        Response out = new Response();
        out.watchRun = card;
        out.plainTextFallback = card.plainTextFallback;
        return out;
    }
}
