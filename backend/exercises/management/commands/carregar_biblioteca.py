from django.core.management.base import BaseCommand
from django.db import transaction

from exercises.library import ALIASES, demo_url, load_entries, normalize
from exercises.models import Exercise


class Command(BaseCommand):
    help = (
        'Cria/atualiza os exercícios da biblioteca (exercises/data/biblioteca.json). '
        'Pode rodar quantas vezes quiser: não duplica nada.'
    )

    @transaction.atomic
    def handle(self, *args, **options):
        from planning.models import PlannedExercise
        from tracking.models import PerformedExercise

        entries = load_entries()
        created = updated = 0
        library = {}
        for entry in entries:
            fields = {
                'name': entry['nome'],
                'description': '\n'.join(entry['passos']),
                'primary_muscle': entry['grupo'],
                'secondary_muscles': entry['secundarios'],
                'equipment': entry['equipamento'],
                'category': entry['categoria'],
                'measure': 'time' if entry.get('medida') == 'tempo' else 'reps',
                'demonstration_url': demo_url(entry),
                'is_active': True,
            }
            exercise, was_created = Exercise.objects.get_or_create(source_id=entry['id'], defaults=fields)
            if was_created:
                created += 1
            elif any(getattr(exercise, k) != v for k, v in fields.items()):
                for k, v in fields.items():
                    setattr(exercise, k, v)
                exercise.save()
                updated += 1
            library[entry['id']] = exercise

        # Exercícios antigos, cadastrados à mão, com o mesmo nome de um da biblioteca:
        # o treino planejado e o histórico passam para o da biblioteca e o antigo some da lista.
        by_name = {normalize(e['nome']): e['id'] for e in entries}
        merged = []
        for old in Exercise.objects.filter(source_id__isnull=True, owner__isnull=True, is_active=True):
            key = normalize(old.name)
            slug = by_name.get(key) or ALIASES.get(key)
            if not slug:
                continue
            target = library[slug]
            PlannedExercise.objects.filter(exercise=old).update(exercise=target)
            PerformedExercise.objects.filter(exercise=old).update(exercise=target)
            old.is_active = False
            old.save(update_fields=['is_active'])
            merged.append(f'"{old.name}" -> "{target.name}"')

        self.stdout.write(self.style.SUCCESS(
            f'Biblioteca: {len(entries)} exercícios ({created} novos, {updated} atualizados).'
        ))
        for line in merged:
            self.stdout.write(f'  Unificado: {line}')
