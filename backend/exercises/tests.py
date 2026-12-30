from io import StringIO
from pathlib import Path

from django.contrib.staticfiles import finders
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from planning.models import PlannedExercise

from .library import load_entries
from .models import MUSCLE_CHOICES, Exercise


def load_library():
    call_command('carregar_biblioteca', stdout=StringIO())


# Ícones que o app sabe desenhar (frontend/src/components/CardioIcon.tsx)
CARDIO_ICONS = {'run', 'walk', 'bike', 'swim', 'row', 'rope', 'stairs', 'elliptical', 'hiit', 'heart'}


class LibraryTests(TestCase):
    """Biblioteca de exercícios que vem com o app (exercises/data/biblioteca.json)."""

    def test_data_file_is_consistent(self):
        entries = load_entries()
        self.assertGreaterEqual(len(entries), 120)
        muscles = {m for m, _ in MUSCLE_CHOICES}
        self.assertEqual({e['grupo'] for e in entries}, muscles)  # todos os 14 grupos têm exercício
        self.assertEqual(len({e['id'] for e in entries}), len(entries))
        self.assertEqual(len({e['nome'].lower() for e in entries}), len(entries))
        for e in entries:
            self.assertTrue(set(e['secundarios']) <= muscles, e['id'])
            self.assertTrue(e['passos'] and e['equipamento'], e['id'])
            if e['grupo'] == 'Cardio':
                # Cardio usa ícone desenhado pelo app, não GIF
                self.assertIn(e['icone'], CARDIO_ICONS, e['id'])
                continue
            gif = finders.find(f"exercises/gifs/{e['id']}.gif")
            self.assertIsNotNone(gif, e['id'])
            self.assertEqual(Path(gif).read_bytes()[:6], b'GIF89a')

    def test_load_is_idempotent_and_merges_old_duplicates(self):
        user = User.objects.create_user(username='u@example.com', password='treino-forte-2026')
        old = Exercise.objects.create(name='Supino Reto', primary_muscle='Peito',
                                      demonstration_url='https://giphy.com/gifs/x-123')
        custom = Exercise.objects.create(name='Meu exercício', primary_muscle='Peito')
        planned = PlannedExercise.objects.create(user=user, exercise=old, sets=3, reps='10', day_of_week=0)

        load_library()
        load_library()
        total = len(load_entries())
        self.assertEqual(Exercise.objects.exclude(source_id=None).count(), total)

        bench = Exercise.objects.get(source_id='bench-press')
        self.assertEqual(bench.name, 'Supino reto com barra')
        self.assertEqual(bench.demonstration_url, '/static/exercises/gifs/bench-press.gif')
        self.assertIn('\n', bench.description)
        planned.refresh_from_db()
        old.refresh_from_db()
        custom.refresh_from_db()
        self.assertEqual(planned.exercise, bench)  # o treino passou para o da biblioteca
        self.assertFalse(old.is_active)
        self.assertTrue(custom.is_active)  # nome diferente: fica como está

    def test_library_api_search_and_absolute_gif_url(self):
        load_library()
        user = User.objects.create_user(username='u@example.com', password='treino-forte-2026')
        client = APIClient()
        client.force_authenticate(user)

        res = client.get('/api/v1/planning/library/', {'search': 'triceps testa'})
        self.assertEqual(res.status_code, 200)
        names = [e['name'] for e in res.data]
        self.assertIn('Tríceps testa com barra', names)
        item = res.data[0]
        self.assertTrue(item['demonstration_url'].startswith('http://testserver/static/exercises/gifs/'))
        self.assertTrue(item['description'])

        res = client.get('/api/v1/planning/library/', {'muscle': 'Adutores'})
        self.assertTrue(res.data and all(e['primary_muscle'] == 'Adutores' for e in res.data))
        res = client.get('/api/v1/planning/library/', {'equipment': 'Halteres', 'muscle': 'Bíceps'})
        self.assertTrue(res.data and all(e['equipment'] == 'Halteres' for e in res.data))

        bench = Exercise.objects.get(source_id='bench-press')
        res = client.post('/api/v1/planning/exercises/', {
            'exercise': bench.id, 'day_of_week': 1, 'sets': 4, 'reps': '8-10', 'weight': 40,
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data['demonstration_url'].endswith('/static/exercises/gifs/bench-press.gif'))
        self.assertEqual(res.data['category'], 'Composto')
        week = client.get('/api/v1/planning/weekly/').data
        self.assertEqual(week[1]['exercises'][0]['secondary_muscles'], ['Tríceps', 'Ombros'])

    def test_reorder_and_move_between_days(self):
        load_library()
        user = User.objects.create_user(username='u@example.com', password='treino-forte-2026')
        client = APIClient()
        client.force_authenticate(user)
        ids = []
        for slug in ['bench-press', 'dumbbell-flys', 'cable-crossover']:
            ex = Exercise.objects.get(source_id=slug)
            res = client.post('/api/v1/planning/exercises/', {
                'exercise': ex.id, 'day_of_week': 0, 'sets': 3, 'reps': '10',
            }, format='json')
            ids.append(res.data['id'])

        def day_names(day):
            return [e['name'] for e in client.get('/api/v1/planning/weekly/').data[day]['exercises']]

        # último vai para o topo
        res = client.post(f'/api/v1/planning/exercises/{ids[2]}/move/', {'position': 0}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(day_names(0), ['Crossover na polia', 'Supino reto com barra', 'Crucifixo reto com halteres'])
        # posição maior que a lista vai para o fim
        client.post(f'/api/v1/planning/exercises/{ids[2]}/move/', {'position': 99}, format='json')
        self.assertEqual(day_names(0)[-1], 'Crossover na polia')
        # outro dia
        client.post(f'/api/v1/planning/exercises/{ids[0]}/move/', {'day_of_week': 2}, format='json')
        self.assertEqual(day_names(2), ['Supino reto com barra'])
        self.assertEqual(len(day_names(0)), 2)
        self.assertEqual(client.post(f'/api/v1/planning/exercises/{ids[1]}/move/', {}, format='json').status_code, 400)
        self.assertEqual(client.post(f'/api/v1/planning/exercises/{ids[1]}/move/', {'position': -1}, format='json').status_code, 400)
