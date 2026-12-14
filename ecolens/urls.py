from django.urls import path
from .views import (
    EcoLensAnalyzeView,
    EcoLensHistoryView,
    EcoLensCompleteDiyView,
    LiveImpactStatsView,
)

urlpatterns = [
    path('ecolens/analyze/', EcoLensAnalyzeView.as_view(), name='ecolens-analyze'),
    path('ecolens/history/', EcoLensHistoryView.as_view(), name='ecolens-history'),
    path('ecolens/complete-diy/', EcoLensCompleteDiyView.as_view(), name='ecolens-complete-diy'),
    path('impact/stats/', LiveImpactStatsView.as_view(), name='impact-stats'),
]
