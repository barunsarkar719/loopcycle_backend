from django.urls import path
from .views import VerifyAuthView, UserMeView

urlpatterns = [
    path('auth/verify/', VerifyAuthView.as_view(), name='auth-verify'),
    path('users/me/', UserMeView.as_view(), name='user-me'),
]
