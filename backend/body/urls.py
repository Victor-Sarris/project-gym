from django.urls import path

from .views import MeasurementDetailView, MeasurementListView, MeasurementPhotoView

urlpatterns = [
    path('body/measurements/', MeasurementListView.as_view(), name='body-measurements'),
    path('body/measurements/<int:pk>/', MeasurementDetailView.as_view(), name='body-measurement-detail'),
    path('body/measurements/<int:pk>/photo/', MeasurementPhotoView.as_view(), name='body-measurement-photo'),
]
