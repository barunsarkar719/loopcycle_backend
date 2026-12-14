from django.contrib import admin
from django.urls import path, include
from django.views.generic import TemplateView
from django.views.decorators.cache import never_cache
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path('admin/', admin.site.urls),

    # All REST API endpoints
    path('api/', include('users.urls')),
    path('api/', include('listings.urls')),
    path('api/', include('messaging.urls')),
    path('api/', include('ecolens.urls')),

    # Multi-page frontend routes (never cache stale HTML)
    path('', never_cache(TemplateView.as_view(template_name='index.html')), name='home'),
    path('ecolens/', never_cache(TemplateView.as_view(template_name='ecolens.html')), name='ecolens-page'),
    path('exchange/', never_cache(TemplateView.as_view(template_name='exchange.html')), name='exchange-page'),
    path('impact/', never_cache(TemplateView.as_view(template_name='impact.html')), name='impact-page'),
    path('donate/', never_cache(TemplateView.as_view(template_name='donate.html')), name='donate-page'),
]

# Serve CSS, JS, and media assets cleanly
urlpatterns += static('/', document_root=settings.BASE_DIR / 'frontend')
