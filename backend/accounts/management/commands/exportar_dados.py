from django.core import serializers
from django.core.management.base import BaseCommand

from accounts.models import User
from exercises.models import Exercise
from planning.models import PlannedExercise
from tracking.models import PerformedExercise, WorkoutRecord


class Command(BaseCommand):
    help = "Exporta usuários, exercícios, planejamento e treinos para JSON (sem contas de teste)."

    def add_arguments(self, parser):
        parser.add_argument('arquivo', nargs='?', default='dados-iniciais.json')

    def handle(self, *args, arquivo, **options):
        users = list(User.objects.exclude(email__iendswith='@projectgym.local'))
        for user in users:
            user.avatar = ''  # a foto local não existe em produção

        objects = [
            *users,
            *Exercise.objects.all(),
            *PlannedExercise.objects.filter(user__in=users),
            *WorkoutRecord.objects.filter(user__in=users),
            *PerformedExercise.objects.filter(workout_record__user__in=users),
        ]
        with open(arquivo, 'w', encoding='utf-8') as f:
            serializers.serialize('json', objects, indent=2, stream=f)

        self.stdout.write(self.style.SUCCESS(
            f'{len(users)} usuário(s) e {len(objects) - len(users)} registro(s) exportados para {arquivo}'
        ))
