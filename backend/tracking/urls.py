from django.urls import path

from .views import CalendarView, ConfirmWorkoutView
from .views_session import ProgressDetailView, ProgressListView, SummaryView, WorkoutSessionView

urlpatterns = [
    path('tracking/calendar/', CalendarView.as_view(), name='calendar'),
    path('tracking/confirm/', ConfirmWorkoutView.as_view(), name='confirm-workout'),
    path('tracking/sessions/', WorkoutSessionView.as_view(), name='workout-session'),
    path('tracking/progress/', ProgressListView.as_view(), name='progress'),
    path('tracking/progress/<int:exercise_id>/', ProgressDetailView.as_view(), name='progress-detail'),
    path('tracking/summary/', SummaryView.as_view(), name='tracking-summary'),
]