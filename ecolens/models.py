import uuid
from django.db import models
from django.conf import settings


class EcoScan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='ecoscan_history',
    )
    object_name = models.CharField(max_length=255)
    material_type = models.CharField(max_length=255)
    recycling_potential = models.IntegerField(default=0)
    diy_potential = models.IntegerField(default=0)
    disposal_guidance = models.TextField()
    diy_ideas = models.JSONField(default=list, blank=True)
    before_after_concept = models.JSONField(default=dict, blank=True)
    image_preview = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.object_name} ({self.material_type}) - Recycle {self.recycling_potential}%"
