from django.contrib import admin

from .models import BodyMeasurement


@admin.register(BodyMeasurement)
class BodyMeasurementAdmin(admin.ModelAdmin):
    list_display = ('user', 'date', 'weight', 'waist', 'body_fat')
    list_filter = ('date',)
    raw_id_fields = ('user',)
