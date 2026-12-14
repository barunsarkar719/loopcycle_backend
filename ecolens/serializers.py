from rest_framework import serializers
from .models import EcoScan


class EcoScanSerializer(serializers.ModelSerializer):
    class Meta:
        model = EcoScan
        fields = [
            'id',
            'user',
            'object_name',
            'material_type',
            'recycling_potential',
            'diy_potential',
            'disposal_guidance',
            'diy_ideas',
            'before_after_concept',
            'image_preview',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']
