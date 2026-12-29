"""Roda no build da Vercel, a cada deploy.

1. Aplica as migrações no Postgres.
2. Se existir dados-iniciais.json e o banco estiver sem usuários, importa os dados
   (gerado com "python manage.py exportar_dados dados-iniciais.json").
3. Cria/atualiza a biblioteca de exercícios (exercises/data/biblioteca.json).
"""
import os
from pathlib import Path

import django
from django.core.management import call_command

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()

from django.conf import settings  # noqa: E402

if 'postgresql' not in settings.DATABASES['default']['ENGINE']:
    print('Sem DATABASE_URL: pulando migrações (conecte o banco Neon ao projeto).')
else:
    call_command('migrate', interactive=False)

    from accounts.models import User  # noqa: E402

    initial = Path(__file__).with_name('dados-iniciais.json')
    if initial.exists() and not User.objects.exists():
        print('Banco vazio: importando dados-iniciais.json...')
        call_command('loaddata', str(initial))
    elif initial.exists():
        print('O banco já tem dados: dados-iniciais.json foi ignorado.')
    # Não deixa a cópia dos dados (com e-mails e senhas criptografadas) dentro da função publicada
    initial.unlink(missing_ok=True)

    call_command('carregar_biblioteca')
