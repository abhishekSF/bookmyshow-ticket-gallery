@JsonAccess(serializable='always' deserializable='always')
global class WatchRunResponse {
    @AuraEnabled global String title;
    @AuraEnabled global String titleId;
    @AuraEnabled global Integer watchCount;
    @AuraEnabled global List<WatchRunStop> stops;
    @AuraEnabled global String plainTextFallback;
}
