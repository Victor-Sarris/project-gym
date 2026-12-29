import secrets
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.files.base import ContentFile
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from config.images import square_jpeg

from .models import PasswordResetCode, User
from .serializers import LoginSerializer, RegisterSerializer, UserProfileSerializer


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
        # Recorta no centro, deixa quadrada e pequena
        jpeg = square_jpeg(request.data.get('image'))

        user = request.user
        if user.avatar:
            user.avatar.delete(save=False)
        user.avatar.save(f'{user.pk}-{uuid.uuid4().hex[:8]}.jpg', ContentFile(jpeg), save=True)
        return Response(UserProfileSerializer(user, context={'request': request}).data)

    def delete(self, request):
        user = request.user
        if user.avatar:
            user.avatar.delete(save=True)
        return Response(UserProfileSerializer(user, context={'request': request}).data)


# --- Esqueci minha senha (código de 6 dígitos por e-mail) ---

RESET_CODE_MINUTES = 15
RESET_MAX_ATTEMPTS = 5
RESET_RESEND_SECONDS = 60
RESET_OK = {'detail': 'Se o e-mail estiver cadastrado, enviamos um código para ele.'}
RESET_INVALID = {'code': ['Código inválido ou expirado. Peça um novo.']}


def find_user_by_email(email):
    return User.objects.filter(email__iexact=(email or '').strip(), is_active=True).first()


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if not settings.EMAIL_CONFIGURED:
            return Response(
                {'detail': 'O envio de e-mail ainda não foi configurado no servidor.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        email = serializers.EmailField().run_validation(request.data.get('email'))
        user = find_user_by_email(email)
        # A resposta é sempre a mesma: não dá para descobrir quais e-mails têm conta
        if not user:
            return Response(RESET_OK)

        now = timezone.now()
        recent = user.password_reset_codes.filter(
            used=False, created_at__gte=now - timedelta(seconds=RESET_RESEND_SECONDS)
        ).exists()
        if recent:
            return Response(RESET_OK)

        code = f'{secrets.randbelow(1_000_000):06d}'
        user.password_reset_codes.filter(used=False).update(used=True)
        PasswordResetCode.objects.create(
            user=user, code_hash=make_password(code), expires_at=now + timedelta(minutes=RESET_CODE_MINUTES)
        )
        send_mail(
            'Seu código do Project Gym',
            f'Olá, {user.first_name or user.username}!\n\n'
            f'Seu código para criar uma senha nova é: {code}\n\n'
            f'Ele vale por {RESET_CODE_MINUTES} minutos. Se não foi você que pediu, é só ignorar este e-mail.',
            None,
            [user.email],
        )
        return Response(RESET_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = serializers.EmailField().run_validation(request.data.get('email'))
        code = str(request.data.get('code') or '').strip()
        password = request.data.get('password') or ''
        user = find_user_by_email(email)
        reset = user and user.password_reset_codes.filter(used=False, expires_at__gt=timezone.now()).order_by(
            '-created_at').first()
        if not reset or reset.attempts >= RESET_MAX_ATTEMPTS:
            return Response(RESET_INVALID, status=status.HTTP_400_BAD_REQUEST)

        reset.attempts += 1
        reset.save(update_fields=['attempts'])
        if not check_password(code, reset.code_hash):
            return Response(RESET_INVALID, status=status.HTTP_400_BAD_REQUEST)

        try:
            validate_password(password, user)
        except DjangoValidationError as error:
            return Response({'password': list(error.messages)}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(password)
        user.save(update_fields=['password'])
        reset.used = True
        reset.save(update_fields=['used'])
        # Já entra no app com a senha nova
        data = tokens_for(user)
        data['user'] = UserProfileSerializer(user, context={'request': request}).data
        return Response(data)
