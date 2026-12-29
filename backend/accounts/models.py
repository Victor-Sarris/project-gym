from django.db import models
from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    SEX_CHOICES = [('M', 'Masculino'), ('F', 'Feminino')]

    age = models.PositiveIntegerField(null=True, blank=True, default=25)
    # Mudança aqui: DecimalField -> FloatField
    weight = models.FloatField(null=True, blank=True, default=75.0)
    height = models.FloatField(null=True, blank=True, default=175.0)
    # Define qual corpo (masculino ou feminino) aparece no mapa muscular
    sex = models.CharField(max_length=1, choices=SEX_CHOICES, default='M')
    # max_length maior porque em produção o campo guarda a URL completa do Vercel Blob
    avatar = models.ImageField(upload_to='avatars/', max_length=500, null=True, blank=True)

    def __str__(self):
        return self.first_name or self.username
