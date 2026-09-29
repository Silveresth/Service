from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static

from .views import index

urlpatterns = [
    path('', index, name='home'),
    # Adresse de l'admin Django réglable (ADMIN_URL) : ne pas la laisser à « admin/ » en production
    path(settings.ADMIN_URL, admin.site.urls),
    path('api/commerce/', include('commerce.urls')),
    path('api/', include('service.urls')),
]

# Serve media files in development
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

