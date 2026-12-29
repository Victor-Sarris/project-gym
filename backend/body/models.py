from django.conf import settings
from django.db import models


class BodyMeasurement(models.Model):
    """Peso, medidas (cm) e foto de progresso de um dia. Tudo opcional."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='measurements')
    date = models.DateField()
    weight = models.FloatField(null=True, blank=True)
    body_fat = models.FloatField(null=True, blank=True)  # %
    chest = models.FloatField(null=True, blank=True)
    waist = models.FloatField(null=True, blank=True)
    hip = models.FloatField(null=True, blank=True)
    arm = models.FloatField(null=True, blank=True)
    thigh = models.FloatField(null=True, blank=True)
    notes = models.TextField(blank=True)
    photo = models.ImageField(upload_to='progress/', max_length=500, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date']
        unique_together = ('user', 'date')  # um registro por dia (mandar de novo atualiza)
