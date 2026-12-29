from django.urls import path
from .views import (
    ApplyTemplateView,
    ExerciseLibraryView,
    ManageExerciseView,
    MoveExerciseView,
    TemplateListView,
    WeeklyPlanningView,
)

urlpatterns = [
    path('planning/weekly/', WeeklyPlanningView.as_view(), name='weekly-planning'),
    path('planning/library/', ExerciseLibraryView.as_view(), name='exercise-library'), # NOVO
    path('planning/exercises/', ManageExerciseView.as_view(), name='manage-exercise'),
    path('planning/exercises/<int:pk>/', ManageExerciseView.as_view(), name='manage-exercise-detail'),
    path('planning/exercises/<int:pk>/move/', MoveExerciseView.as_view(), name='move-exercise'),
    path('planning/templates/', TemplateListView.as_view(), name='planning-templates'),
    path('planning/templates/<slug:template_id>/apply/', ApplyTemplateView.as_view(), name='planning-template-apply'),
]