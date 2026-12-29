from django.contrib import admin
from .models import Exercise

@admin.register(Exercise)
class ExerciseAdmin(admin.ModelAdmin):
    list_display = ('name', 'primary_muscle', 'equipment', 'category', 'is_active', 'source_id', 'owner')
    list_filter = ('is_active', 'primary_muscle', 'equipment', 'category')
    raw_id_fields = ('owner',)
    search_fields = ('name', 'source_id')
    readonly_fields = ('source_id',)