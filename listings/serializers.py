from rest_framework import serializers
from .models import Listing, BarterOffer, DisposalCenter
from users.serializers import UserSerializer


class ListingSerializer(serializers.ModelSerializer):
    seller_details = UserSerializer(source='seller', read_only=True)
    condition = serializers.CharField(required=False, default='good')

    class Meta:
        model = Listing
        fields = [
            'id',
            'seller',
            'seller_details',
            'title',
            'description',
            'category',
            'condition',
            'looking_for',
            'photo_urls',
            'status',
            'created_at',
        ]
        read_only_fields = ['id', 'seller', 'created_at']

    def validate_condition(self, value):
        """Clean and normalize condition values to LoopCycle 2.0 choices."""
        v = str(value).lower().strip()
        if 'like_new' in v or 'like new' in v or 'new' in v:
            return 'like_new'
        if 'repair' in v or 'broken' in v or 'waste' in v:
            return 'needs_minor_repair'
        if 'fair' in v or 'used' in v:
            return 'fair'
        return 'good'


class BarterOfferSerializer(serializers.ModelSerializer):
    offering_user_details = UserSerializer(source='offering_user', read_only=True)

    class Meta:
        model = BarterOffer
        fields = [
            'id',
            'listing',
            'offering_user',
            'offering_user_details',
            'offered_item_description',
            'status',
            'created_at',
        ]
        read_only_fields = ['id', 'offering_user', 'status', 'created_at']


class DisposalCenterSerializer(serializers.ModelSerializer):
    class Meta:
        model = DisposalCenter
        fields = [
            'id',
            'name',
            'city',
            'address',
            'contact',
            'accepted_items',
            'center_type',
            'created_at',
        ]
        read_only_fields = ['id', 'seller', 'created_at']
