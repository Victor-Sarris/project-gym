from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class UserProfileSerializer(serializers.ModelSerializer):
    avatar = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'age', 'weight', 'height', 'sex', 'avatar', 'weekly_goal']
        read_only_fields = ['id', 'username', 'email', 'avatar']

    def get_avatar(self, obj):
        if not obj.avatar:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.avatar.url) if request else obj.avatar.url

    # Validações extras (o Django já faz algumas, mas isso garante a regra de negócio)
    def validate_first_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("O nome não pode ficar vazio.")
        return value.strip()

    def validate_weekly_goal(self, value):
        if not 1 <= value <= 7:
            raise serializers.ValidationError("A meta deve ficar entre 1 e 7 treinos por semana.")
        return value

    def validate_age(self, value):
        if value is not None and not 0 < value < 120:
            raise serializers.ValidationError("A idade deve estar entre 1 e 119 anos.")
        return value

    def validate_weight(self, value):
        if value is not None and not 0 < value < 400:
            raise serializers.ValidationError("O peso deve estar entre 1 e 399 kg.")
        return value

    def validate_height(self, value):
        if value is not None and not 50 <= value <= 250:
            raise serializers.ValidationError("A altura deve estar entre 50 e 250 cm.")
        return value


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    sex = serializers.ChoiceField(choices=User.SEX_CHOICES, default='M')

    def validate_name(self, value):
        if not value.strip():
            raise serializers.ValidationError("Informe seu nome.")
        return value.strip()

    def validate_email(self, value):
        value = value.strip().lower()
        if User.objects.filter(Q(username__iexact=value) | Q(email__iexact=value)).exists():
            raise serializers.ValidationError("Já existe uma conta com este e-mail.")
        return value

    def validate(self, attrs):
        candidate = User(username=attrs['email'], email=attrs['email'], first_name=attrs['name'])
        try:
            validate_password(attrs['password'], candidate)
        except DjangoValidationError as error:
            raise serializers.ValidationError({'password': list(error.messages)})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data['email'],
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['name'],
            sex=validated_data['sex'],
        )


class LoginSerializer(TokenObtainPairSerializer):
    """Aceita o nome de usuário (ex: admin) ou o e-mail da conta."""

    default_error_messages = {
        'no_active_account': 'E-mail/usuário ou senha incorretos.',
    }

    def validate(self, attrs):
        identifier = attrs.get(self.username_field, '').strip()
        user = (
            User.objects.filter(username__iexact=identifier).first()
            or User.objects.filter(email__iexact=identifier).first()
        )
        attrs[self.username_field] = user.username if user else identifier
        return super().validate(attrs)
