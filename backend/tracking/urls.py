from django.urls import path
from .views import CalendarView, ConfirmWorkoutView

urlpatterns = [
    path('tracking/calendar/', CalendarView.as_view(), name='calendar'),
    path('tracking/confirm/', ConfirmWorkoutView.as_view(), name='confirm-workout'),
]