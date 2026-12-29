from django.db import migrations

# Chave do mapa muscular -> nome padronizado (o mesmo de MUSCLE_CHOICES)
CANONICAL = {
    'peitoral': 'Peito', 'costas': 'Costas', 'ombros': 'Ombros', 'biceps': 'Bíceps',
    'triceps': 'Tríceps', 'antebracos': 'Antebraço', 'abdomen': 'Abdômen', 'trapezio': 'Trapézio',
    'lombar': 'Lombar', 'gluteos': 'Glúteos', 'quadriceps': 'Quadríceps',
    'posterior_coxa': 'Posterior de coxa', 'adutores': 'Adutores', 'panturrilhas': 'Panturrilhas',
}


def normalize(apps, schema_editor):
    """Ajusta nomes escritos à mão no admin (ex: "peito" -> "Peito") para os nomes da lista."""
    from muscle_map.muscles import muscle_key

    Exercise = apps.get_model('exercises', 'Exercise')
    for exercise in Exercise.objects.all():
        key = muscle_key(exercise.primary_muscle)
        if key:
            exercise.primary_muscle = CANONICAL[key]
        secondary = []
        for name in exercise.secondary_muscles or []:
            key = muscle_key(name)
            secondary.append(CANONICAL[key] if key else name)
        exercise.secondary_muscles = secondary
        exercise.save(update_fields=['primary_muscle', 'secondary_muscles'])


class Migration(migrations.Migration):

    dependencies = [
        ('exercises', '0003_alter_exercise_primary_muscle'),
    ]

    operations = [
        migrations.RunPython(normalize, migrations.RunPython.noop),
    ]
