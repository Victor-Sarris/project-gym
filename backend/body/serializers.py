from django.utils import timezone
from rest_framework import serializers

from .models import BodyMeasurement

FIELDS_RANGE = {
    'weight': (1, 400, 'O peso deve ficar entre 1 e 400 kg.'),
    'body_fat': (1, 75, 'O percentual de gordura deve ficar entre 1 e 75%.'),
    'chest': (20, 250, 'Medida do peito fora do normal (20 a 250 cm).'),
    'waist': (20, 250, 'Medida da cintura fora do normal (20 a 250 cm).'),
    'hip': (20, 250, 'Medida do quadril fora do normal (20 a 250 cm).'),
    'arm': (10, 100, 'Medida do braço fora do normal (10 a 100 cm).'),
    'thigh': (10, 150, 'Medida da coxa fora do normal (10 a 150 cm).'),
}


class BodyMeasurementSerializer(serializers.ModelSerializer):
    photo = serializers.SerializerMethodField()

    class Meta:
        model = BodyMeasurement
        fields = ['id', 'date', 'weight', 'body_fat', 'chest', 'waist', 'hip', 'arm', 'thigh', 'notes', 'photo']
        read_only_fields = ['id', 'photo']
        validators = []  # o "um por dia" é tratado na view (atualiza em vez de dar erro)

    def get_photo(self, obj):
        if not obj.photo:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.photo.url) if request else obj.photo.url

    def validate_date(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError('A data não pode ser no futuro.')
        return value

    def validate(self, attrs):
        for field, (low, high, message) in FIELDS_RANGE.items():
            value = attrs.get(field)
            if value is not None and not low <= value <= high:
                raise serializers.ValidationError({field: message})
        return attrs
