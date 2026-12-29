from rest_framework import serializers
from .models import PlannedExercise
from exercises.models import Exercise


class ExerciseLibrarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Exercise
        # Trocamos 'difficulty' por 'category' e usamos 'demonstration_url' que existe no modelo
        fields = ['id', 'name', 'primary_muscle', 'secondary_muscles', 'equipment', 'category', 'demonstration_url']


class PlannedExerciseSerializer(serializers.ModelSerializer):
    # Só exercícios ativos da biblioteca podem ser planejados
    exercise = serializers.PrimaryKeyRelatedField(queryset=Exercise.objects.filter(is_active=True))

    name = serializers.CharField(source='exercise.name', read_only=True)
    muscleGroup = serializers.CharField(source='exercise.primary_muscle', read_only=True)
    equipment = serializers.CharField(source='exercise.equipment', read_only=True)

    # Mapeando diretamente a URL do seu modelo
    demonstration_url = serializers.CharField(source='exercise.demonstration_url', read_only=True)

    restTime = serializers.CharField(source='rest_time', required=False, allow_blank=True)

    # No banco o campo se chama 'weight_used'; o app usa 'weight' como número
    weight = serializers.FloatField(source='weight_used', required=False, min_value=0, max_value=999.99)

    class Meta:
        model = PlannedExercise
        fields = [
            'id', 'exercise', 'name', 'muscleGroup', 'sets', 'reps',
            'weight', 'restTime', 'equipment', 'notes', 'demonstration_url', 'order', 'day_of_week'
        ]
        read_only_fields = ['id', 'order', 'day_of_week']