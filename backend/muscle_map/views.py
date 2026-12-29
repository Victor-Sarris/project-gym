import re
from datetime import timedelta

from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from planning.models import PlannedExercise
from tracking.models import WorkoutRecord

from .muscles import MUSCLE_GROUPS, muscle_key


def parse_reps(reps):
    # "10" -> 10, "8-10" -> 9 (média da faixa), texto sem número -> 10
    numbers = [int(n) for n in re.findall(r'\d+', reps)[:2]]
    return sum(numbers) / len(numbers) if numbers else 10


class MuscleMapView(APIView):
    def get(self, request):
        user = request.user

        # Todos os músculos começam como "não treinado"
        muscles = {
            key: {"status": "untrained", "name": name, "lastTrained": "Nunca", "exercises": 0, "volume": "0 kg"}
            for key, name in MUSCLE_GROUPS.items()
        }

        today = timezone.localdate()

        # Treinos confirmados dos últimos dias, do mais recente para o mais antigo
        recent_workouts = WorkoutRecord.objects.filter(
            user=user,
            is_confirmed=True,
            date__gte=today - timedelta(days=3),
            date__lte=today,
        ).order_by('-date')

        for record in recent_workouts:
            days_ago = (today - record.date).days

            # Define a cor (status) baseada nos dias passados
            if days_ago == 0:
                status, last_trained_text = "trained", "Hoje"
            elif days_ago == 1:
                status, last_trained_text = "trained", "Ontem"
            else:
                status, last_trained_text = "recovering", f"Há {days_ago} dias"

            # O usuário confirmou o dia: usamos o que estava planejado para aquele dia da semana
            # (record.date.weekday() retorna 0 para Segunda, 6 para Domingo)
            planned_for_day = PlannedExercise.objects.filter(
                user=user, day_of_week=record.date.weekday()
            ).select_related('exercise')

            # Agrupa para não sobrescrever se o usuário treinou Peito e Tríceps no mesmo dia
            worked = {}
            for plan in planned_for_day:
                primary = muscle_key(plan.exercise.primary_muscle)
                secondary = {muscle_key(m) for m in (plan.exercise.secondary_muscles or [])}
                for key in {primary, *secondary} - {None}:
                    data = worked.setdefault(key, {"exercises": 0, "volume": 0})
                    data["exercises"] += 1
                    if key == primary:
                        # Volume estimado: séries x repetições x carga (só no músculo principal)
                        data["volume"] += plan.sets * parse_reps(plan.reps) * float(plan.weight_used)

            # Só marca se nenhum treino mais recente já marcou esse músculo
            for key, data in worked.items():
                if muscles[key]["status"] == "untrained":
                    muscles[key].update({
                        "status": status,
                        "lastTrained": last_trained_text,
                        "exercises": data["exercises"],
                        "volume": f"{data['volume']:.0f} kg",
                    })

        return Response(muscles)
