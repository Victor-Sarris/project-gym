"""Biblioteca de exercícios que vem com o app.

- data/biblioteca.json: ilustrações e instruções adaptadas do Everkinetic (CC BY-SA 4.0)
- data/cardio.json: cardio, com ícones desenhados pelo app
- data/extras.json: exercícios que o Everkinetic não tem (ex.: elevação pélvica), com GIF próprio
- data/calistenia.json: calistenia (pistol, L-sit, parada de mão, dragon flag...), GIFs do Workout Guide
  ("medida": "tempo" = série medida em segundos)
Veja CREDITOS.md na raiz do projeto.
"""
import json
import re
from pathlib import Path

from django.conf import settings

from muscle_map.muscles import strip_accents

DATA_FILE = Path(__file__).with_name('data') / 'biblioteca.json'
# Cardio (corrida, bicicleta, natação...): sem GIF, o app desenha um ícone ("icon:<nome>")
CARDIO_FILE = Path(__file__).with_name('data') / 'cardio.json'
# Exercícios que faltavam no Everkinetic, com GIF desenhado para o app
EXTRA_FILE = Path(__file__).with_name('data') / 'extras.json'
CALISTHENICS_FILE = Path(__file__).with_name('data') / 'calistenia.json'
GIF_PATH = 'exercises/gifs/{}.gif'

# Nomes que já existiam no app (cadastrados à mão) -> exercício da biblioteca.
# Comparação sem acento e sem diferença de maiúsculas.
ALIASES = {
    'supino reto': 'bench-press',
    'supino inclinado': 'incline-bench-press',
    'supino declinado': 'decline-barbell-bench-press',
    'remada baixa': 'seated-cable-rows',
    'puxada frontal': 'wide-grip-lat-pull-down',
    'puxada alta': 'wide-grip-lat-pull-down',
    'agachamento': 'barbell-squat',
    'agachamento livre': 'barbell-squat',
    'elevacao pelvica': 'barbell-hip-thrust',
    'hip thrust': 'barbell-hip-thrust',
    'rosca direta': 'biceps-curls-with-barbell',
    'triceps testa': 'lying-triceps-press-with-barbell',
    'elevacao lateral': 'lateral-dumbbell-raises',
    'stiff': 'romanian-dead-lift',
    'levantamento terra': 'barbell-dead-lifts',
    'flexao de bracos': 'push-ups',
}


def normalize(text):
    text = strip_accents(text or '').lower()
    return re.sub(r'[^a-z0-9]+', ' ', text).strip()


def load_entries():
    entries = []
    for path in (DATA_FILE, EXTRA_FILE, CALISTHENICS_FILE, CARDIO_FILE):
        with open(path, encoding='utf-8') as f:
            entries += json.load(f)['exercicios']
    return entries


def demo_url(entry):
    if entry.get('icone'):
        return f"icon:{entry['icone']}"
    return gif_url(entry['id'])


def gif_url(slug):
    return f"{settings.STATIC_URL.rstrip('/')}/" + GIF_PATH.format(slug)


def absolute_url(request, url):
    """Caminho /static/... vira link completo (o app roda em outro endereço)."""
    if url and url.startswith('/') and request is not None:
        return request.build_absolute_uri(url)
    return url


def matches_search(exercise, query):
    """Busca sem acento: todas as palavras precisam aparecer no nome, grupo ou equipamento."""
    haystack = normalize(f'{exercise.name} {exercise.primary_muscle} {exercise.equipment}')
    return all(word in haystack for word in normalize(query).split())
