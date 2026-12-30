from rest_framework import serializers
from .models import PlannedExercise
from exercises.library import absolute_url
from exercises.models import Exercise


class ExerciseLibrarySerializer(serializers.ModelSerializer):
    demonstration_url = serializers.SerializerMethodField()
    # Criado pela própria pessoa (pode apagar)
    is_custom = serializers.SerializerMethodField()
    is_cardio = serializers.BooleanField(read_only=True)
    is_timed = serializers.BooleanField(read_only=True)

    class Meta:
        model = Exercise
        fields = [
            'id', 'name', 'primary_muscle', 'secondary_muscles', 'equipment', 'category',
            'description', 'demonstration_url', 'is_custom', 'is_cardio', 'is_timed',
        ]

    def get_demonstration_url(self, obj):
        return absolute_url(self.context.get('request'), obj.demonstration_url)

    def get_is_custom(self, obj):
        return obj.owner_id is not None


class PlannedExerciseSerializer(serializers.ModelSerializer):
    # Só exercícios ativos da biblioteca podem ser planejados
    exercise = serializers.PrimaryKeyRelatedField(queryset=Exercise.objects.filter(is_active=True))
    is_custom = serializers.SerializerMethodField()
    is_cardio = serializers.BooleanField(source='exercise.is_cardio', read_only=True)
    is_timed = serializers.BooleanField(source='exercise.is_timed', read_only=True)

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
    # Cardio
    duration_minutes = serializers.IntegerField(required=False, allow_null=True, min_value=1, max_value=600)
    distance_km = serializers.FloatField(required=False, allow_null=True, min_value=0, max_value=999.99)
    reps = serializers.CharField(max_length=50, required=False, allow_blank=True)

    class Meta:
        model = PlannedExercise
        fields = [
            'id', 'exercise', 'name', 'muscleGroup', 'secondary_muscles', 'is_custom', 'is_cardio', 'is_timed', 'sets', 'reps',
            'weight', 'restTime', 'duration_minutes', 'distance_km', 'equipment', 'category', 'description', 'notes',
            'demonstration_url', 'order', 'day_of_week'
        ]
        read_only_fields = ['id', 'order', 'day_of_week']

    def get_demonstration_url(self, obj):
        return absolute_url(self.context.get('request'), obj.exercise.demonstration_url)

    def get_is_custom(self, obj):
        return obj.exercise.owner_id is not None

    def validate_exercise(self, exercise):
        # Exercício criado por outra pessoa não pode entrar no seu plano
        request = self.context.get('request')
        if exercise.owner_id and (not request or exercise.owner_id != request.user.id):
            raise serializers.ValidationError('Exercício não encontrado.')
        return exercise

    def validate(self, attrs):
        exercise = attrs.get('exercise') or getattr(self.instance, 'exercise', None)
        if exercise is not None and exercise.is_cardio:
            # Cardio é uma "série" só, medida em tempo (e distância, se quiser)
            duration = attrs.get('duration_minutes', getattr(self.instance, 'duration_minutes', None)) or 30
            distance = attrs.get('distance_km', getattr(self.instance, 'distance_km', None)) or None
            attrs.update(duration_minutes=duration, distance_km=distance, sets=1, weight_used=0, rest_time='')
            attrs['reps'] = f'{duration} min'
        else:
            attrs.pop('duration_minutes', None)
            attrs.pop('distance_km', None)
            if self.instance is None and not attrs.get('reps', '').strip():
                raise serializers.ValidationError({'reps': ['Informe as repetições.']})
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data.get('distance_km') is not None:
            data['distance_km'] = float(data['distance_km'])
        return data