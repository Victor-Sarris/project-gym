from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path('admin/', admin.site.urls),

    # Aqui está o prefixo!
    path('api/v1/', include([
        path('', include('accounts.urls')),
        path('', include('exercises.urls')),
        path('', include('planning.urls')),
        path('', include('tracking.urls')),
        path('', include('muscle_map.urls')),
        path('', include('body.urls')),
    ])),

    # Documentação
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/schema/swagger-ui/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
]

# Em desenvolvimento o próprio Django serve as fotos de perfil
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)