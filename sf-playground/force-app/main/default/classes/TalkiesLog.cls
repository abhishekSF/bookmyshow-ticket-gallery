/**
 * Shared reads for the Talkies agent actions.
 * Queries run in user mode, so the agent user's object, field and sharing
 * access is enforced. Long text verdicts are filtered in Apex because SOQL
 * cannot filter a long text area.
 */
public inherited sharing class TalkiesLog {
    public static final Double DEFAULT_ASPECT = 2.20;

    private static final Map<String, String> ALIASES = new Map<String, String>{
        'pcx' => 'prasads-pcx',
        'prasads pcx' => 'prasads-pcx',
        'prasads screen 6' => 'prasads-pcx',
        'screen 6' => 'prasads-pcx',
        'prasads hdr' => 'prasads-hdr',
        'prasads screen 4' => 'prasads-hdr',
        'aaa' => 'aaa-epiq',
        'aaa epiq' => 'aaa-epiq',
        'aaa led' => 'aaa-epiq',
        'allu' => 'allu-dolby',
        'allu dolby' => 'allu-dolby',
        'dolby cinema' => 'allu-dolby',
        'odeon' => 'hyd-inox-odeon-s8',
        'odeon screen 8' => 'hyd-inox-odeon-s8',
        'inox odeon' => 'hyd-inox-odeon-s8',
        'shiva ganga' => 'shiva-ganga',
        'art epiq' => 'art-epiq',
        'inox sattva' => 'inox-neck-s4',
        'sattva' => 'inox-neck-s4',
        'devi' => 'devi-70mm',
        'devi 70mm' => 'devi-70mm'
    };

    public static String resolveHall(String raw) {
        if (String.isBlank(raw)) {
            return null;
        }
        String token = raw.trim().toLowerCase();
        if (ALIASES.containsKey(token)) {
            return ALIASES.get(token);
        }
        return token.replace(' ', '-');
    }

    public static List<String> hallIds(String csv, Integer cap) {
        List<String> ids = new List<String>();
        if (String.isBlank(csv)) {
            return ids;
        }
        for (String part : csv.split(',')) {
            String resolved = resolveHall(part);
            if (String.isNotBlank(resolved) && !ids.contains(resolved) && ids.size() < cap) {
                ids.add(resolved);
            }
        }
        return ids;
    }

    public static String feet(Double value) {
        if (value == null) {
            return null;
        }
        Decimal scaled = Decimal.valueOf(String.valueOf(value)).setScale(1);
        String text = String.valueOf(scaled);
        return text.endsWith('.0') ? text.substring(0, text.length() - 2) : text;
    }

    public static String widthText(Double primary, Double competing) {
        if (primary == null && competing == null) {
            return 'Width not published';
        }
        if (competing == null) {
            return feet(primary) + ' ft';
        }
        if (primary == null) {
            return feet(competing) + ' ft';
        }
        return feet(primary) + ' ft and ' + feet(competing) +
            ' ft (sources disagree; not averaged)';
    }

    public static String titleIdFor(String raw) {
        if (String.isBlank(raw)) {
            return null;
        }
        String token = raw.trim().toLowerCase();
        if (token == 'dune' || token == 'dune part three' || token == 'dune: part three' ||
            token == 'dune 3' || token == 'dune part 3') {
            return 'dune-part-three';
        }
        return token.replace(' ', '-').replace(':', '');
    }
}
