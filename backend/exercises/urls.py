from django.urls import path

from .views import CustomExerciseView

# A biblioteca fica em planning/urls.py (planning/library/)
urlpatterns = [
    path('exercises/', CustomExerciseView.as_view(), name='custom-exercise'),
    path('exercises/<int:pk>/', CustomExerciseView.as_view(), name='custom-exercise-detail'),
]
