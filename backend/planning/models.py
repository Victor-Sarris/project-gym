from django.db import models
from django.conf import settings
from exercises.models import Exercise


class PlannedExercise(models.Model):
    DAYS_OF_WEEK = [
        (0, 'Segunda'), (1, 'Terça'), (2, 'Quarta'), (3, 'Quinta'),
        (4, 'Sexta'), (5, 'Sábado'), (6, 'Domingo')
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='planned_exercises')
    exercise = models.ForeignKey(Exercise, on_delete=models.CASCADE)
    day_of_week = models.IntegerField(choices=DAYS_OF_WEEK)
    sets = models.PositiveIntegerField(default=3)
    reps = models.CharField(max_length=50)  # Ex: "8-10"
    weight_used = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    rest_time = models.CharField(max_length=50, blank=True)
    # Cardio: meta de tempo (min) e distância (km, opcional) no lugar de séries e carga
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    distance_km = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    notes = models.TextField(blank=True)
    order = models.PositiveIntegerField(default=0)  # Para ordenação na coluna
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['day_of_week', 'order']