@JsonAccess(serializable='always' deserializable='always')
global class HallCompareItem {
    @AuraEnabled global String auditoriumId;
    @AuraEnabled global String venueName;
    @AuraEnabled global String screenName;
    @AuraEnabled global Double widthFtPrimary;
    @AuraEnabled global Double widthFtCompeting;
    @AuraEnabled global Double activeHeightFt;
    @AuraEnabled global Double scalePercent;
    @AuraEnabled global String specStatus;
    @AuraEnabled global Boolean isDisputed;
    @AuraEnabled global Boolean notImax;
    @AuraEnabled global String projectionTech;
    @AuraEnabled global String audioSystem;
    @AuraEnabled global String latestPictureVerdict;
    @AuraEnabled global String latestSoundVerdict;
    @AuraEnabled global Integer totalVisits;
    @AuraEnabled global Boolean eceoApprovedHall;
    @AuraEnabled global String sourceCitation;
    @AuraEnabled global String checkedAt;
}
