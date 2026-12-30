import uuid

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from rest_framework import serializers, status
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from config.images import fitted_jpeg
from planning.models import PlannedExercise
from planning.serializers import ExerciseLibrarySerializer

from .models import MUSCLE_CHOICES, Exercise

MUSCLES = [m for m, _ in MUSCLE_CHOICES]


class CustomExerciseSerializer(serializers.ModelSerializer):
    """Exercício que a pessoa cria no app (foto opcional, em base64)."""

    image = serializers.CharField(write_only=True, required=False, allow_blank=True)
    secondary_muscles = serializers.ListField(
        child=serializers.ChoiceField(choices=MUSCLES), required=False, max_length=6
    )

    class Meta:
        model = Exercise
        fields = ['name', 'primary_muscle', 'secondary_muscles', 'equipment', 'description', 'measure', 'image']

    def validate_name(self, value):
        value = value.strip()
        if len(value) < 2:
            raise serializers.ValidationError('Dê um nome ao exercício.')
        return value

    def validate(self, attrs):
        primary = attrs.get('primary_muscle') or getattr(self.instance, 'primary_muscle', None)
        attrs['secondary_muscles'] = [m for m in attrs.get('secondary_muscles', []) if m != primary]
        return attrs

    def save_image(self, exercise, data_url):
        name = default_storage.save(f'exercises/{exercise.owner_id}-{uuid.uuid4().hex[:8]}.jpg',
                                    ContentFile(fitted_jpeg(data_url, (800, 600))))
        exercise.demonstration_url = default_storage.url(name)
        exercise.save(update_fields=['demonstration_url'])


class CustomExerciseView(APIView):
    def post(self, request):
        serializer = CustomExerciseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image = serializer.validated_data.pop('image', '')
        exercise = Exercise.objects.create(owner=request.user, category='Meu exercício', **serializer.validated_data)
        if image:
            serializer.save_image(exercise, image)
        elif exercise.is_cardio:
            exercise.demonstration_url = 'icon:heart'
            exercise.save(update_fields=['demonstration_url'])
        return Response(ExerciseLibrarySerializer(exercise, context={'request': request}).data,
                        status=status.HTTP_201_CREATED)

    def patch(self, request, pk):
        exercise = get_object_or_404(Exercise, pk=pk, owner=request.user, is_active=True)
        serializer = CustomExerciseSerializer(exercise, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        image = serializer.validated_data.pop('image', '')
        serializer.save()
        if image:
            serializer.save_image(exercise, image)
        return Response(ExerciseLibrarySerializer(exercise, context={'request': request}).data)

    def delete(self, request, pk):
        exercise = get_object_or_404(Exercise, pk=pk, owner=request.user, is_active=True)
        # Sai da lista e do planejamento, mas o histórico de treinos com ele continua
        PlannedExercise.objects.filter(user=request.user, exercise=exercise).delete()
        exercise.is_active = False
        exercise.save(update_fields=['is_active'])
        return Response(status=status.HTTP_204_NO_CONTENT)
