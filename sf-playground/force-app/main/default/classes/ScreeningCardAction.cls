/**
 * One logged visit, redrawn as a stub. The card has no seat, price, show time,
 * companion or booking field, because those fields are not in the org.
 */
global with sharing class ScreeningCardAction {
    @JsonAccess(serializable='always' deserializable='always')
    global class Request {
        @InvocableVariable(required=true label='Screening id' description='Public screening id, for example 2026-12-22-dune-part-three')
        global String screeningId;
    }

    @JsonAccess(serializable='always' deserializable='always')
    global class Response {
        @InvocableVariable(label='Screening')
        global ScreeningCardResponse screening;
        @InvocableVariable(label='Plain text')
        global String plainTextFallback;
    }

    @InvocableMethod(
        label='Show screening card'
        description='Returns one logged visit: film, date, hall, format as shown, row zone, evidence and separate picture and sound verdicts.'
    )
    global static List<Response> showCard(List<Request> requests) {
        List<Response> outputs = new List<Response>();
        for (Request req : requests) {
            outputs.add(build(req));
        }
        return outputs;
    }

    private static Response build(Request req) {
        ScreeningCardResponse card = new ScreeningCardResponse();
        card.found = false;
        String screeningId = req == null ? null : req.screeningId;
        if (String.isBlank(screeningId)) {
            card.plainTextFallback = 'Name a screening id from the log.';
            return wrap(card);
        }
        screeningId = screeningId.trim();

        List<Screening__c> rows;
        try {
            rows = [
                SELECT Screening_Id__c, Watch_Date__c, Watch_Number__c, Format_As_Shown__c,
                       Language__c, Row_Zone__c, Evidence_Status__c, Picture_Verdict__c,
                       Sound_Verdict__c, Movie__r.Name,
                       Auditorium__r.Venue_Name__c, Auditorium__r.Screen_Name__c
                FROM Screening__c
                WHERE Screening_Id__c = :screeningId
                WITH USER_MODE
                LIMIT 1
            ];
        } catch (QueryException ex) {
            card.plainTextFallback = 'The running user cannot read the screening records.';
            return wrap(card);
        }
        if (rows.isEmpty()) {
            card.screeningId = screeningId;
            card.plainTextFallback = 'No screening in the log has id ' + screeningId + '.';
            return wrap(card);
        }

        Screening__c row = rows[0];
        card.found = true;
        card.screeningId = row.Screening_Id__c;
        card.title = row.Movie__r == null ? null : row.Movie__r.Name;
        card.watchDate = row.Watch_Date__c;
        card.formatAsShown = row.Format_As_Shown__c;
        card.language = row.Language__c;
        card.rowZone = row.Row_Zone__c;
        card.evidenceStatus = row.Evidence_Status__c;
        card.pictureVerdict = row.Picture_Verdict__c;
        card.soundVerdict = row.Sound_Verdict__c;
        card.watchNumber = row.Watch_Number__c == null ? null : Integer.valueOf(row.Watch_Number__c);
        if (row.Auditorium__r != null) {
            card.venueName = row.Auditorium__r.Venue_Name__c;
            card.screenName = row.Auditorium__r.Screen_Name__c;
        } else {
            card.venueName = 'Auditorium unknown';
        }
        card.plainTextFallback = card.title + ', ' + card.watchDate + ', ' + card.venueName +
            ' ' + (card.screenName == null ? '' : card.screenName) + ', ' + card.formatAsShown +
            ', row zone ' + card.rowZone + ', ' + card.evidenceStatus + '.';
        return wrap(card);
    }

    private static Response wrap(ScreeningCardResponse card) {
        Response out = new Response();
        out.screening = card;
        out.plainTextFallback = card.plainTextFallback;
        return out;
    }
}
