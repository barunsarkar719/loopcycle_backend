from django.urls import path
from .views import EcoLensAnalyzeView, EcoLensHistoryView

urlpatterns = [
    path('ecolens/analyze/', EcoLensAnalyzeView.as_view(), name='ecolens-analyze'),
    path('ecolens/history/', EcoLensHistoryView.as_view(), name='ecolens-history'),
]
