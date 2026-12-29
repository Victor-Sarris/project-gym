from rest_framework import serializers, status
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from exercises.library import matches_search
from exercises.models import Exercise

from .models import PlannedExercise
from .serializers import ExerciseLibrarySerializer, PlannedExerciseSerializer

DAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"]
FULL_DAYS = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"]
day_field = serializers.IntegerField(min_value=0, max_value=6)


def next_order(user, day):
    # Posição no final da lista do dia
    last = PlannedExercise.objects.filter(user=user, day_of_week=day).order_by('-order').first()
    return last.order + 1 if last else 0


class ExerciseLibraryView(APIView):
    def get(self, request):
        search = request.query_params.get('search', '')
        muscle = request.query_params.get('muscle', '')
        equipment = request.query_params.get('equipment', '')

        exercises = Exercise.objects.filter(is_active=True).order_by('name')
        if muscle:
            exercises = exercises.filter(primary_muscle__iexact=muscle)
        if equipment:
            exercises = exercises.filter(equipment__iexact=equipment)
        if search:
            # Sem acento: "triceps" acha "Tríceps testa"
            exercises = [e for e in exercises if matches_search(e, search)]

        return Response(ExerciseLibrarySerializer(exercises, many=True, context={'request': request}).data)


class WeeklyPlanningView(APIView):
    def get(self, request):
        planned = PlannedExercise.objects.filter(user=request.user).select_related('exercise').order_by('order', 'id')

        response_data = []
        for i in range(7):
            day_exercises = [p for p in planned if p.day_of_week == i]
            response_data.append({
                "id": str(i), "shortName": DAYS[i], "dayName": FULL_DAYS[i],
                "isRestDay": False,
                "exercises": PlannedExerciseSerializer(day_exercises, many=True, context={'request': request}).data,
            })
        return Response(response_data)


class ManageExerciseView(APIView):
    def post(self, request):
        serializer = PlannedExerciseSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        day = day_field.run_validation(request.data.get('day_of_week', 0))
        serializer.save(user=request.user, day_of_week=day, order=next_order(request.user, day))
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def patch(self, request, pk):
        exercise = get_object_or_404(PlannedExercise, pk=pk, user=request.user)
        serializer = PlannedExerciseSerializer(exercise, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, pk):
        get_object_or_404(PlannedExercise, pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MoveExerciseView(APIView):
    """Move o exercício para outro dia (vai para o fim da lista) e/ou para outra posição no dia.

    Corpo: {"day_of_week": 0-6} e/ou {"position": 0..n} (posição dentro do dia, começando em 0).
    """

    def post(self, request, pk):
        exercise = get_object_or_404(PlannedExercise, pk=pk, user=request.user)
        day = request.data.get('day_of_week')
        position = request.data.get('position')
        if day is None and position is None:
            return Response({"error": "Informe day_of_week ou position."}, status=status.HTTP_400_BAD_REQUEST)

        if day is not None:
            new_day = day_field.run_validation(day)
            if new_day != exercise.day_of_week:
                exercise.order = next_order(request.user, new_day)
                exercise.day_of_week = new_day
                exercise.save()

        if position is not None:
            position = serializers.IntegerField(min_value=0).run_validation(position)
            siblings = list(
                PlannedExercise.objects.filter(user=request.user, day_of_week=exercise.day_of_week)
                .exclude(pk=exercise.pk).order_by('order', 'id')
            )
            siblings.insert(min(position, len(siblings)), exercise)
            for index, item in enumerate(siblings):
                if item.order != index:
                    item.order = index
                    item.save(update_fields=['order'])

        exercise.refresh_from_db()
        return Response(PlannedExerciseSerializer(exercise, context={'request': request}).data)
