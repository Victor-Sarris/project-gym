from django.urls import path
from .views import WeeklyPlanningView, MoveExerciseView, ManageExerciseView, ExerciseLibraryView

urlpatterns = [
    path('planning/weekly/', WeeklyPlanningView.as_view(), name='weekly-planning'),
    path('planning/library/', ExerciseLibraryView.as_view(), name='exercise-library'), # NOVO
    path('planning/exercises/', ManageExerciseView.as_view(), name='manage-exercise'),
    path('planning/exercises/<int:pk>/', ManageExerciseView.as_view(), name='manage-exercise-detail'),
    path('planning/exercises/<int:pk>/move/', MoveExerciseView.as_view(), name='move-exercise'),
]