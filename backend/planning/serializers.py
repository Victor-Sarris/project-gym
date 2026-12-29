from rest_framework import serializers
from .models import PlannedExercise
from exercises.library import absolute_url
from exercises.models import Exercise


class ExerciseLibrarySerializer(serializers.ModelSerializer):
    demonstration_url = serializers.SerializerMethodField()

    class Meta:
        model = Exercise
        fields = [
            'id', 'name', 'primary_muscle', 'secondary_muscles', 'equipment', 'category',
            'description', 'demonstration_url',
        ]

    def get_demonstration_url(self, obj):
        return absolute_url(self.context.get('request'), obj.demonstration_url)


class PlannedExerciseSerializer(serializers.ModelSerializer):
    # Só exercícios ativos da biblioteca podem ser planejados
    exercise = serializers.PrimaryKeyRelatedField(queryset=Exercise.objects.filter(is_active=True))

    name = serializers.CharField(source='exercise.name', read_only=True)
    muscleGroup = serializers.CharField(source='exercise.primary_muscle', read_only=True)
    equipment = serializers.CharField(source='exercise.equipment', read_only=True)

    secondary_muscles = serializers.JSONField(source='exercise.secondary_muscles', read_only=True)
    category = serializers.CharField(source='exercise.category', read_only=True)
    description = serializers.CharField(source='exercise.description', read_only=True)
    demonstration_url = serializers.SerializerMethodField()

    restTime = serializers.CharField(source='rest_time', required=False, allow_blank=True)

    # No banco o campo se chama 'weight_used'; o app usa 'weight' como número
    weight = serializers.FloatField(source='weight_used', required=False, min_value=0, max_value=999.99)

    class Meta:
        model = PlannedExercise
        fields = [
            'id', 'exercise', 'name', 'muscleGroup', 'secondary_muscles', 'sets', 'reps',
            'weight', 'restTime', 'equipment', 'category', 'description', 'notes',
            'demonstration_url', 'order', 'day_of_week'
        ]
        read_only_fields = ['id', 'order', 'day_of_week']

    def get_demonstration_url(self, obj):
        return absolute_url(self.context.get('request'), obj.exercise.demonstration_url)