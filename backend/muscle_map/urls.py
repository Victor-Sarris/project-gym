from django.urls import path
from .views import MuscleMapView

urlpatterns = [
    path('muscle-map/', MuscleMapView.as_view(), name='muscle-map'),
]