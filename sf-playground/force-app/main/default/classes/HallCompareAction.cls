/**
 * Compares up to three halls. Published and competing widths are both returned.
 * They are never averaged. Prasads PCX is marked as not IMAX.
 */
global with sharing class HallCompareAction {
    @JsonAccess(serializable='always' deserializable='always')
    global class Request {
        @InvocableVariable(required=true label='Halls' description='Up to 3 auditorium ids or names, comma-separated. Example: prasads-pcx, aaa-epiq, allu-dolby')
        global String auditoriumIdsCsv;
        @InvocableVariable(label='Aspect ratio' description='Film aspect ratio such as 2.20. Defaults to 2.20.')
        global Double aspectRatio;
    }

    @JsonAccess(serializable='always' deserializable='always')
    global class Response {
        @InvocableVariable(label='Comparison')
        global HallCompareResponse comparison;
        @InvocableVariable(label='Plain text')
        global String plainTextFallback;
    }

    @InvocableMethod(
        label='Compare halls'
        description='Returns published hall specs, both widths when sources disagree, and the latest picture and sound verdicts. No seat, price, show time or booking fields.'
    )
    global static List<Response> compareHalls(List<Request> requests) {
        List<Response> outputs = new List<Response>();
        for (Request req : requests) {
            outputs.add(build(req));
        }
        return outputs;
    }

    private static Response build(Request req) {
        Double ratio = (req != null && req.aspectRatio != null && req.aspectRatio > 1)
            ? req.aspectRatio
            : TalkiesLog.DEFAULT_ASPECT;
        List<String> ids = TalkiesLog.hallIds(req == null ? null : req.auditoriumIdsCsv, 3);

        HallCompareResponse card = new HallCompareResponse();
        card.comparisonTitle = 'Hall comparison';
        card.aspectRatioLabel = String.valueOf(Decimal.valueOf(ratio).setScale(2)) + ':1';
        card.halls = new List<HallCompareItem>();

        if (ids.isEmpty()) {
            card.plainTextFallback = 'Name up to three halls, for example prasads-pcx, aaa-epiq, allu-dolby.';
            return wrap(card);
        }

        Map<String, Auditorium__c> byId = new Map<String, Auditorium__c>();
        try {
            for (Auditorium__c hall : [
                SELECT Auditorium_Id__c, Venue_Name__c, Screen_Name__c, Width_Ft_Primary__c,
                       Width_Ft_Competing__c, Spec_Status__c, Projection_Tech__c, Audio_System__c,
                       Source_Citation__c, Checked_At__c, Total_Visits__c, ECEO_Approved_Hall__c
                FROM Auditorium__c
                WHERE Auditorium_Id__c IN :ids
                WITH USER_MODE
            ]) {
                byId.put(hall.Auditorium_Id__c, hall);
            }
        } catch (QueryException ex) {
            card.plainTextFallback = 'The running user cannot read the hall records.';
            return wrap(card);
        }

        Map<String, Screening__c> latest = latestVerdicts(ids);
        Double maxWidth = 0;
        for (String id : ids) {
            Auditorium__c hall = byId.get(id);
            if (hall != null && hall.Width_Ft_Primary__c != null && hall.Width_Ft_Primary__c > maxWidth) {
                maxWidth = hall.Width_Ft_Primary__c;
            }
        }
        card.maxWidthFt = maxWidth == 0 ? null : maxWidth;

        List<String> lines = new List<String>();
        List<String> missing = new List<String>();
        for (String id : ids) {
            Auditorium__c hall = byId.get(id);
            if (hall == null) {
                missing.add(id);
                continue;
            }
            HallCompareItem item = new HallCompareItem();
            item.auditoriumId = hall.Auditorium_Id__c;
            item.venueName = hall.Venue_Name__c;
            item.screenName = hall.Screen_Name__c;
            item.widthFtPrimary = hall.Width_Ft_Primary__c;
            item.widthFtCompeting = hall.Width_Ft_Competing__c;
            item.specStatus = String.isBlank(hall.Spec_Status__c) ? 'unverified' : hall.Spec_Status__c;
            item.isDisputed = hall.Width_Ft_Competing__c != null || item.specStatus == 'disputed';
            item.notImax = hall.Auditorium_Id__c == 'prasads-pcx';
            item.projectionTech = hall.Projection_Tech__c;
            item.audioSystem = hall.Audio_System__c;
            item.totalVisits = hall.Total_Visits__c == null ? 0 : Integer.valueOf(hall.Total_Visits__c);
            item.eceoApprovedHall = hall.ECEO_Approved_Hall__c == true;
            item.sourceCitation = hall.Source_Citation__c;
            item.checkedAt = hall.Checked_At__c;
            if (hall.Width_Ft_Primary__c != null) {
                item.activeHeightFt = Decimal.valueOf(hall.Width_Ft_Primary__c / ratio).setScale(1);
                item.scalePercent = maxWidth == 0
                    ? 0
                    : Decimal.valueOf((hall.Width_Ft_Primary__c / maxWidth) * 100).setScale(1);
            } else {
                item.scalePercent = 0;
            }
            Screening__c verdict = latest.get(id);
            if (verdict != null) {
                item.latestPictureVerdict = verdict.Picture_Verdict__c;
                item.latestSoundVerdict = verdict.Sound_Verdict__c;
            }
            card.halls.add(item);

            String line = item.venueName + ' ' + item.screenName + ': ' +
                TalkiesLog.widthText(item.widthFtPrimary, item.widthFtCompeting);
            if (item.notImax == true) {
                line += '. PCX, not IMAX';
            }
            lines.add(line);
        }
        if (!missing.isEmpty()) {
            lines.add('No hall record for ' + String.join(missing, ', '));
        }
        card.plainTextFallback = lines.isEmpty()
            ? 'No matching halls.'
            : String.join(lines, ' | ');
        return wrap(card);
    }

    private static Map<String, Screening__c> latestVerdicts(List<String> ids) {
        Map<String, Screening__c> latest = new Map<String, Screening__c>();
        List<Screening__c> rows;
        try {
            rows = [
                SELECT Auditorium__r.Auditorium_Id__c, Picture_Verdict__c, Sound_Verdict__c, Watch_Date__c
                FROM Screening__c
                WHERE Auditorium__r.Auditorium_Id__c IN :ids
                WITH USER_MODE
                ORDER BY Watch_Date__c DESC
            ];
        } catch (QueryException ex) {
            return latest;
        }
        for (Screening__c row : rows) {
            String id = row.Auditorium__r == null ? null : row.Auditorium__r.Auditorium_Id__c;
            if (id == null || latest.containsKey(id)) {
                continue;
            }
            if (String.isNotBlank(row.Picture_Verdict__c) || String.isNotBlank(row.Sound_Verdict__c)) {
                latest.put(id, row);
            }
        }
        return latest;
    }

    private static Response wrap(HallCompareResponse card) {
        Response out = new Response();
        out.comparison = card;
        out.plainTextFallback = card.plainTextFallback;
        return out;
    }
}
