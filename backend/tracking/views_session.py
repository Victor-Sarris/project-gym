from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from exercises.library import absolute_url
from exercises.models import Exercise
from planning.models import PlannedExercise

from .models import PerformedExercise, PerformedSet, WorkoutRecord
from .progress import (
    cardio_points, cardio_record, session_points, streak_summary, suggestion, timed_points, timed_suggestion,
)
from .serializers import WorkoutRecordSerializer, WorkoutSessionSerializer


class WorkoutSessionView(APIView):
    """Salva o treino do modo treino. Mandar de novo o mesmo dia substitui (bom para a fila sem internet)."""

    @transaction.atomic
    def post(self, request):
        serializer = WorkoutSessionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        ids = {e['exercise'] for e in data['exercises']}
        allowed = {ex.pk: ex for ex in Exercise.visible_to(request.user).filter(pk__in=ids)}
        if ids - set(allowed):
            return Response({'exercises': ['Exercício não encontrado.']}, status=status.HTTP_400_BAD_REQUEST)

        record, _ = WorkoutRecord.objects.get_or_create(user=request.user, date=data['date'])
        record.is_confirmed = True
        record.confirmed_at = timezone.now()
        if data.get('duration_minutes'):
            record.duration_minutes = data['duration_minutes']
        if 'notes' in data:
            record.notes = data['notes']
        record.save()

        record.exercises.all().delete()
        for order, item in enumerate(data['exercises']):
            if allowed[item['exercise']].is_cardio:
                if item.get('duration_minutes'):
                    PerformedExercise.objects.create(
                        workout_record=record, exercise_id=item['exercise'], order=order,
                        sets_done=1, reps_done='', weight_used=0,
                        duration_minutes=item['duration_minutes'], distance_km=item.get('distance_km') or None,
                    )
                continue
            sets = [s for s in item['sets'] if s['reps'] > 0]
            if not sets:
                continue
            performed = PerformedExercise.objects.create(
                workout_record=record, exercise_id=item['exercise'], order=order,
                sets_done=len(sets), reps_done=','.join(str(s['reps']) for s in sets)[:50],
                weight_used=min(max(s['weight'] for s in sets), 999.99),
            )
            PerformedSet.objects.bulk_create([
                PerformedSet(performed_exercise=performed, order=i, reps=s['reps'], weight=s['weight'])
                for i, s in enumerate(sets)
            ])
        return Response(WorkoutRecordSerializer(record).data, status=status.HTTP_201_CREATED)


def performed_for(user, exercise_id=None):
    qs = PerformedExercise.objects.filter(
        workout_record__user=user, workout_record__is_confirmed=True
    ).select_related('workout_record', 'exercise').prefetch_related('sets')
    if exercise_id is not None:
        qs = qs.filter(exercise_id=exercise_id)
    return qs.order_by('workout_record__date', 'order')


class ProgressListView(APIView):
    """Exercícios que a pessoa já fez no modo treino, do mais recente para o mais antigo."""

    def get(self, request):
        summary = {}
        for pe in performed_for(request.user):
            cardio = pe.exercise.is_cardio
            if cardio and not pe.duration_minutes:
                continue
            item = summary.setdefault(pe.exercise_id, {
                'exercise': pe.exercise_id,
                'name': pe.exercise.name,
                'primary_muscle': pe.exercise.primary_muscle,
                'demonstration_url': absolute_url(request, pe.exercise.demonstration_url),
                'is_cardio': cardio,
                'is_timed': pe.exercise.is_timed,
                'sessions': 0,
                'best_weight': 0,
                'last_weight': 0,
            })
            item['sessions'] += 1
            item['last_date'] = pe.workout_record.date.isoformat()
            if cardio:
                distance = float(pe.distance_km) if pe.distance_km is not None else None
                item['last_duration'] = pe.duration_minutes
                item['last_distance'] = distance
                item['best_duration'] = max(item.get('best_duration') or 0, pe.duration_minutes)
                if distance:
                    item['best_distance'] = max(item.get('best_distance') or 0, distance)
            elif pe.exercise.is_timed:
                seconds = max((int(s.reps) for s in pe.sets.all()), default=0)
                item['last_time'] = seconds
                item['best_time'] = max(item.get('best_time') or 0, seconds)
                item['last_weight'] = float(pe.weight_used)
            else:
                item['last_weight'] = float(pe.weight_used)
                item['best_weight'] = max(item['best_weight'], float(pe.weight_used))
        return Response(sorted(summary.values(), key=lambda i: i['last_date'], reverse=True))


class ProgressDetailView(APIView):
    def get(self, request, exercise_id):
        exercise = get_object_or_404(Exercise.visible_to(request.user), pk=exercise_id)
        planned = PlannedExercise.objects.filter(user=request.user, exercise=exercise).order_by('day_of_week').first()
        if exercise.is_cardio:
            points = cardio_points(performed_for(request.user, exercise.pk))
            return Response({
                'exercise': {
                    'id': exercise.pk,
                    'name': exercise.name,
                    'primary_muscle': exercise.primary_muscle,
                    'demonstration_url': absolute_url(request, exercise.demonstration_url),
                    'is_cardio': True,
                },
                'planned': {
                    'duration_minutes': planned.duration_minutes,
                    'distance_km': float(planned.distance_km) if planned.distance_km is not None else None,
                } if planned else None,
                'points': points,
                'record': cardio_record(points),
                'suggestion': None,
            })
        if exercise.is_timed:
            points = timed_points(performed_for(request.user, exercise.pk))
            record = None
            for p in points:
                for s in p['sets']:
                    if record is None or (s['seconds'], s['weight']) > (record['seconds'], record['weight']):
                        record = {**s, 'date': p['date']}
            return Response({
                'exercise': {
                    'id': exercise.pk,
                    'name': exercise.name,
                    'primary_muscle': exercise.primary_muscle,
                    'demonstration_url': absolute_url(request, exercise.demonstration_url),
                    'is_timed': True,
                },
                'planned': {'sets': planned.sets, 'reps': planned.reps, 'weight': float(planned.weight_used)}
                if planned else None,
                'points': points,
                'record': record,
                'suggestion': timed_suggestion(points, planned),
            })
        points = session_points(performed_for(request.user, exercise.pk))

        record = None
        for p in points:
            for s in p['sets']:
                if record is None or (s['weight'], s['reps']) > (record['weight'], record['reps']):
                    record = {**s, 'date': p['date']}
        return Response({
            'exercise': {
                'id': exercise.pk,
                'name': exercise.name,
                'primary_muscle': exercise.primary_muscle,
                'demonstration_url': absolute_url(request, exercise.demonstration_url),
            },
            'planned': {'sets': planned.sets, 'reps': planned.reps, 'weight': float(planned.weight_used)}
            if planned else None,
            'points': points,
            'record': record,
            'suggestion': suggestion(points, planned),
        })


class SummaryView(APIView):
    """Meta semanal e sequência de semanas cumpridas."""

    def get(self, request):
        dates = WorkoutRecord.objects.filter(user=request.user, is_confirmed=True).values_list('date', flat=True)
        return Response(streak_summary(list(dates), request.user.weekly_goal or 3))
