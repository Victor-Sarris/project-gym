from django.db import models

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
]


class Exercise(models.Model):
    # Identificador dos exercícios da biblioteca (exercises/data/biblioteca.json).
    # Fica vazio nos exercícios cadastrados à mão no admin.
    source_id = models.CharField(max_length=100, unique=True, null=True, blank=True, editable=False)
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    primary_muscle = models.CharField(max_length=100, choices=MUSCLE_CHOICES)
    # Lista de nomes de MUSCLE_CHOICES, ex: ["Tríceps", "Ombros"]
    secondary_muscles = models.JSONField(default=list, blank=True)
    equipment = models.CharField(max_length=100, blank=True)
    # Link de GIF/imagem (http...) ou caminho de arquivo estático (/static/...)
    demonstration_url = models.CharField(max_length=500, blank=True, null=True)
    category = models.CharField(max_length=100, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name
