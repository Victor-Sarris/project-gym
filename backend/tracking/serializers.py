from django.utils import timezone
from rest_framework import serializers

from .models import WorkoutRecord


class WorkoutRecordSerializer(serializers.ModelSerializer):
    # O frontend espera a propriedade 'confirmed', mas no banco é 'is_confirmed'
    confirmed = serializers.BooleanField(source='is_confirmed', read_only=True)

    class Meta:
        model = WorkoutRecord
        fields = ['id', 'date', 'confirmed', 'duration_minutes', 'notes']


class ConfirmWorkoutSerializer(serializers.Serializer):
    date = serializers.DateField()
    duration_minutes = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=600)
    notes = serializers.CharField(required=False, allow_blank=True)

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("Não dá para confirmar um treino no futuro.")
        return value


class CalendarQuerySerializer(serializers.Serializer):
    month = serializers.IntegerField(min_value=1, max_value=12)
    year = serializers.IntegerField(min_value=2000, max_value=2100)


class SessionSetSerializer(serializers.Serializer):
    # Repetições; nas isometrias (prancha, L-sit...) são os segundos segurados
    reps = serializers.IntegerField(min_value=0, max_value=3600)
    weight = serializers.FloatField(min_value=0, max_value=9999)


class SessionExerciseSerializer(serializers.Serializer):
    exercise = serializers.IntegerField()
    sets = SessionSetSerializer(many=True, max_length=50, required=False, default=list)
    # Cardio: tempo e distância no lugar das séries
    duration_minutes = serializers.IntegerField(required=False, allow_null=True, min_value=0, max_value=1440)
    distance_km = serializers.FloatField(required=False, allow_null=True, min_value=0, max_value=999.99)


class WorkoutSessionSerializer(ConfirmWorkoutSerializer):
    """Treino feito no modo treino: só as séries concluídas vêm do app."""

    exercises = SessionExerciseSerializer(many=True, max_length=40)
