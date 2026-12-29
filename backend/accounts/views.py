import base64
import binascii
import io
import uuid

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import LoginSerializer, RegisterSerializer, UserProfileSerializer

MAX_AVATAR_BYTES = 8 * 1024 * 1024


def tokens_for(user):
    refresh = RefreshToken.for_user(user)
    return {'access': str(refresh.access_token), 'refresh': str(refresh)}


class LoginView(TokenObtainPairView):
    serializer_class = LoginSerializer


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        data = tokens_for(user)
        data['user'] = UserProfileSerializer(user, context={'request': request}).data
        return Response(data, status=status.HTTP_201_CREATED)


class UserProfileView(APIView):
    def get(self, request):
        return Response(UserProfileSerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        serializer = UserProfileSerializer(request.user, data=request.data, partial=True,
                                           context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AvatarView(APIView):
    """Recebe a foto como data URL em base64 (funciona igual no celular e na web)."""

    def post(self, request):
        data = request.data.get('image') or ''
        if ';base64,' in data:
            data = data.split(';base64,', 1)[1]
        try:
            raw = base64.b64decode(data, validate=True)
        except (binascii.Error, ValueError):
            return Response({'image': ['Imagem inválida.']}, status=status.HTTP_400_BAD_REQUEST)
        if not raw:
            return Response({'image': ['Envie uma imagem.']}, status=status.HTTP_400_BAD_REQUEST)
        if len(raw) > MAX_AVATAR_BYTES:
            return Response({'image': ['A imagem deve ter no máximo 8 MB.']}, status=status.HTTP_400_BAD_REQUEST)

        try:
            image = Image.open(io.BytesIO(raw))
            image = ImageOps.exif_transpose(image).convert('RGB')
        except (UnidentifiedImageError, OSError):
            return Response({'image': ['Não foi possível ler essa imagem.']}, status=status.HTTP_400_BAD_REQUEST)

        # Recorta no centro, deixa quadrada e pequena
        image = ImageOps.fit(image, (512, 512))
        output = io.BytesIO()
        image.save(output, format='JPEG', quality=85)

        user = request.user
        if user.avatar:
            user.avatar.delete(save=False)
        user.avatar.save(f'{user.pk}-{uuid.uuid4().hex[:8]}.jpg', ContentFile(output.getvalue()), save=True)
        return Response(UserProfileSerializer(user, context={'request': request}).data)

    def delete(self, request):
        user = request.user
        if user.avatar:
            user.avatar.delete(save=True)
        return Response(UserProfileSerializer(user, context={'request': request}).data)
