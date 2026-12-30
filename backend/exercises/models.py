from django.conf import settings
from django.db import models
from django.db.models import Q

# Os nomes precisam bater com o mapa muscular (muscle_map/views.py)
MUSCLE_CHOICES = [
    ('Peito', 'Peito'),
    ('Costas', 'Costas'),
    ('Ombros', 'Ombros'),
    ('Bíceps', 'Bíceps'),
    ('Tríceps', 'Tríceps'),
    ('Antebraço', 'Antebraço'),
    ('Abdômen', 'Abdômen'),
    ('Trapézio', 'Trapézio'),
    ('Lombar', 'Lombar'),
    ('Glúteos', 'Glúteos'),
    ('Quadríceps', 'Quadríceps'),
    ('Posterior de coxa', 'Posterior de coxa'),
    ('Adutores', 'Adutores'),
    ('Panturrilhas', 'Panturrilhas'),
    # Corrida, bicicleta, natação...: medidos em tempo e distância, não em séries
    ('Cardio', 'Cardio'),
]
CARDIO = 'Cardio'

MEASURE_REPS = 'reps'
MEASURE_TIME = 'time'
MEASURE_CHOICES = [(MEASURE_REPS, 'Repetições'), (MEASURE_TIME, 'Tempo (segundos)')]


class Exercise(models.Model):
    # Identificador dos exercícios da biblioteca (exercises/data/biblioteca.json).
    # Fica vazio nos exercícios cadastrados à mão no admin.
    source_id = models.CharField(max_length=100, unique=True, null=True, blank=True, editable=False)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    # Repetições (padrão) ou segundos por série (isometria)
    measure = models.CharField(max_length=10, choices=MEASURE_CHOICES, default=MEASURE_REPS)
    primary_muscle = models.CharField(max_length=100, choices=MUSCLE_CHOICES)
    # Lista de nomes de MUSCLE_CHOICES, ex: ["Tríceps", "Ombros"]
    secondary_muscles = models.JSONField(default=list, blank=True)
    equipment = models.CharField(max_length=100, blank=True)
    # Link de GIF/imagem (http...) ou caminho de arquivo estático (/static/...)
    demonstration_url = models.CharField(max_length=500, blank=True, null=True)
    category = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    # Exercício criado por um usuário no app (só ele vê). Vazio = biblioteca/admin, todos veem.
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, null=True, blank=True, related_name='custom_exercises'
    )

    def __str__(self):
        return self.name

    @property
    def is_timed(self):
        """Isometria (prancha, L-sit, parada de mão...): cada série é medida em segundos, não em repetições."""
        return self.measure == MEASURE_TIME

    @property
    def is_cardio(self):
        return self.primary_muscle == CARDIO

    @classmethod
    def visible_to(cls, user):
        """Biblioteca + os exercícios que a própria pessoa criou."""
        return cls.objects.filter(Q(owner__isnull=True) | Q(owner=user))
