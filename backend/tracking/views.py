from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import WorkoutRecord
from .serializers import CalendarQuerySerializer, ConfirmWorkoutSerializer, WorkoutRecordSerializer


class CalendarView(APIView):
    def get(self, request):
        # Mês e ano via Query Params (ex: ?month=11&year=2026)
        query = CalendarQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)

        records = WorkoutRecord.objects.filter(
            user=request.user,
            date__month=query.validated_data['month'],
            date__year=query.validated_data['year'],
            is_confirmed=True,
        ).order_by('date')
        return Response(WorkoutRecordSerializer(records, many=True).data)


class ConfirmWorkoutView(APIView):
    def post(self, request):
        serializer = ConfirmWorkoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        # Busca ou cria o registro do dia e confirma
        record, _ = WorkoutRecord.objects.get_or_create(user=request.user, date=data['date'])
        record.is_confirmed = True
        record.confirmed_at = timezone.now()
        if 'duration_minutes' in data:
            record.duration_minutes = data['duration_minutes']
        if 'notes' in data:
            record.notes = data['notes']
        record.save()

        return Response(WorkoutRecordSerializer(record).data)

    def delete(self, request):
        # Data via URL (ex: ?date=2026-11-12)
        date = serializers.DateField().run_validation(request.query_params.get('date'))
        deleted, _ = WorkoutRecord.objects.filter(user=request.user, date=date).delete()
        if not deleted:
            return Response({"status": "Registro não encontrado."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"status": "Confirmação desfeita."})
