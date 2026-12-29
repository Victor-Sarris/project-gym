from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User

@admin.register(User)
class CustomUserAdmin(UserAdmin):
    # Adiciona os campos de peso e idade na tela de edição do admin
    fieldsets = UserAdmin.fieldsets + (
        ('Dados Físicos', {'fields': ('age', 'weight', 'height', 'sex', 'avatar')}),
    )
    list_display = ('username', 'first_name', 'age', 'weight')