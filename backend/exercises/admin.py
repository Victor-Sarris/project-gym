from django.contrib import admin
from .models import Exercise

@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ('name', 'primary_muscle', 'equipment', 'category')
    list_filter = ('primary_muscle', 'equipment', 'category')
    search_fields = ('name',)