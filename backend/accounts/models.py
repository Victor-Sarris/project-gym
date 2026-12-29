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
    # Quantos treinos por semana a pessoa quer fazer (meta e sequência de semanas na tela inicial)
    weekly_goal = models.PositiveSmallIntegerField(default=3)

    def __str__(self):
        return self.first_name or self.username


class PasswordResetCode(models.Model):
    """Código de 6 dígitos enviado por e-mail para trocar a senha (guardado como hash)."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='password_reset_codes')
    code_hash = models.CharField(max_length=128)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)
