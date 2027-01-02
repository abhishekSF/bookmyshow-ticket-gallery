@JsonAccess(serializable='always' deserializable='always')
global class WatchRunStop {
    @AuraEnabled global Integer watchNumber;
    @AuraEnabled global String screeningId;
    @AuraEnabled global String watchDate;
    @AuraEnabled global String venueName;
    @AuraEnabled global String screenName;
    @AuraEnabled global String formatAsShown;
    @AuraEnabled global String rowZone;
    @AuraEnabled global String pictureVerdict;
    @AuraEnabled global String soundVerdict;
    @AuraEnabled global String evidenceStatus;
}
