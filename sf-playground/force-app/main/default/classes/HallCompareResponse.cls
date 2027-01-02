@JsonAccess(serializable='always' deserializable='always')
global class HallCompareResponse {
    @AuraEnabled global String comparisonTitle;
    @AuraEnabled global String aspectRatioLabel;
    @AuraEnabled global Double maxWidthFt;
    @AuraEnabled global List<HallCompareItem> halls;
    @AuraEnabled global String plainTextFallback;
}
