@JsonAccess(serializable='always' deserializable='always')
global class ScreeningCardResponse {
    @AuraEnabled global Boolean found;
    @AuraEnabled global String screeningId;
    @AuraEnabled global String title;
    @AuraEnabled global String watchDate;
    @AuraEnabled global String venueName;
    @AuraEnabled global String screenName;
    @AuraEnabled global String formatAsShown;
    @AuraEnabled global String language;
    @AuraEnabled global String rowZone;
    @AuraEnabled global String evidenceStatus;
    @AuraEnabled global String pictureVerdict;
    @AuraEnabled global String soundVerdict;
    @AuraEnabled global Integer watchNumber;
    @AuraEnabled global String plainTextFallback;
}
