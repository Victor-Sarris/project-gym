from django.db import models
from django.conf import settings
from exercises.models import Exercise


class WorkoutRecord(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='workout_records')
    date = models.DateField()
    is_confirmed = models.BooleanField(default=False)
    confirmed_at = models.DateTimeField(null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        unique_together = ('user', 'date')  # Um registro por dia por usuário


class PerformedExercise(models.Model):
    """Um exercício feito no modo treino (resumo; as séries ficam em PerformedSet)."""

    workout_record = models.ForeignKey(WorkoutRecord, on_delete=models.CASCADE, related_name='exercises')
    exercise = models.ForeignKey(Exercise, on_delete=models.CASCADE)
    sets_done = models.PositiveIntegerField()
    reps_done = models.CharField(max_length=50)  # ex: "10,10,8"
    weight_used = models.DecimalField(max_digits=5, decimal_places=2)  # maior carga do dia
    # Cardio: tempo e distância feitos (musculação deixa vazio)
    duration_minutes = models.PositiveIntegerField(null=True, blank=True)
    distance_km = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']


class PerformedSet(models.Model):
    performed_exercise = models.ForeignKey(PerformedExercise, on_delete=models.CASCADE, related_name='sets')
    order = models.PositiveIntegerField(default=0)
    reps = models.PositiveIntegerField()
    weight = models.DecimalField(max_digits=6, decimal_places=2, default=0)

    class Meta:
        ordering = ['order', 'id']
