import uuid

from django.core.files.base import ContentFile
from rest_framework import status
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from config.images import fitted_jpeg

from .models import BodyMeasurement
from .serializers import BodyMeasurementSerializer


class MeasurementListView(APIView):
    def get(self, request):
        items = BodyMeasurement.objects.filter(user=request.user)
        return Response(BodyMeasurementSerializer(items, many=True, context={'request': request}).data)

    def post(self, request):
        """Cria ou atualiza o registro do dia (o app manda de novo sem duplicar, mesmo sem internet)."""
        serializer = BodyMeasurementSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        item, created = BodyMeasurement.objects.update_or_create(
            user=request.user, date=data.pop('date'), defaults=data
        )
        # O peso mais recente vira o peso do perfil (IMC)
        latest = BodyMeasurement.objects.filter(user=request.user, weight__isnull=False).first()
        if latest and latest.weight and request.user.weight != latest.weight:
            request.user.weight = latest.weight
            request.user.save(update_fields=['weight'])
        return Response(BodyMeasurementSerializer(item, context={'request': request}).data,
                        status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class MeasurementDetailView(APIView):
    def delete(self, request, pk):
        item = get_object_or_404(BodyMeasurement, pk=pk, user=request.user)
        if item.photo:
            item.photo.delete(save=False)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeasurementPhotoView(APIView):
    def post(self, request, pk):
        item = get_object_or_404(BodyMeasurement, pk=pk, user=request.user)
        jpeg = fitted_jpeg(request.data.get('image'))
        if item.photo:
            item.photo.delete(save=False)
        item.photo.save(f'{request.user.pk}-{item.date:%Y%m%d}-{uuid.uuid4().hex[:6]}.jpg', ContentFile(jpeg), save=True)
        return Response(BodyMeasurementSerializer(item, context={'request': request}).data)

    def delete(self, request, pk):
        item = get_object_or_404(BodyMeasurement, pk=pk, user=request.user)
        if item.photo:
            item.photo.delete(save=True)
        return Response(BodyMeasurementSerializer(item, context={'request': request}).data)
