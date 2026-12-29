from django.contrib import admin
from .models import PlannedExercise

@admin.register(PlannedExercise)
class PlannedExerciseAdmin(admin.ModelAdmin):
    list_display = ('user', 'exercise', 'day_of_week', 'sets', 'reps')
    list_filter = ('day_of_week', 'user')