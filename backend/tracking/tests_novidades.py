"""Modo treino, evolução, meta semanal, treinos prontos, exercício próprio, medidas e troca de senha."""
import base64
import io
import re
from datetime import timedelta
from io import StringIO

from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import User
from exercises.models import Exercise
from planning.models import PlannedExercise
from planning.templates import TEMPLATES
from tracking.models import PerformedSet, WorkoutRecord


def tiny_jpeg():
    buffer = io.BytesIO()
    Image.new('RGB', (40, 30), (200, 50, 50)).save(buffer, format='JPEG')
    return 'data:image/jpeg;base64,' + base64.b64encode(buffer.getvalue()).decode()


class BaseCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('carregar_biblioteca', stdout=StringIO())

    def setUp(self):
        self.user = User.objects.create_user(username='ana@example.com', email='ana@example.com',
                                             password='treino-forte-2026', first_name='Ana')
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.today = timezone.localdate()
        self.bench = Exercise.objects.get(source_id='bench-press')


class SessionAndProgressTests(BaseCase):
    def session(self, date, sets, exercise=None):
        return self.client.post('/api/v1/tracking/sessions/', {
            'date': date.isoformat(), 'duration_minutes': 50,
            'exercises': [{'exercise': (exercise or self.bench).id, 'sets': sets}],
        }, format='json')

    def test_session_saves_sets_and_replaces_same_day(self):
        res = self.session(self.today, [{'reps': 10, 'weight': 40}, {'reps': 8, 'weight': 42.5}])
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data['confirmed'])
        self.assertEqual(PerformedSet.objects.count(), 2)
        # Mandar de novo (fila sem internet) não duplica
        self.session(self.today, [{'reps': 12, 'weight': 40}])
        self.assertEqual(PerformedSet.objects.count(), 1)
        self.assertEqual(WorkoutRecord.objects.filter(user=self.user).count(), 1)
        # Mapa muscular usa o que foi feito de verdade
        chest = self.client.get('/api/v1/muscle-map/').data['peitoral']
        self.assertEqual(chest['status'], 'trained')
        self.assertEqual(chest['volume'], '480 kg')

    def test_future_date_and_unknown_exercise_are_rejected(self):
        self.assertEqual(self.session(self.today + timedelta(days=1), [{'reps': 5, 'weight': 10}]).status_code, 400)
        other = User.objects.create_user(username='b@example.com', password='treino-forte-2026')
        private = Exercise.objects.create(name='Segredo', primary_muscle='Peito', owner=other)
        self.assertEqual(self.session(self.today, [{'reps': 5, 'weight': 10}], private).status_code, 400)

    def test_progress_record_and_suggestion(self):
        PlannedExercise.objects.create(user=self.user, exercise=self.bench, day_of_week=0, sets=3, reps='8-10',
                                       weight_used=40)
        for days_ago, weight in [(9, 37.5), (5, 40), (2, 40)]:
            self.session(self.today - timedelta(days=days_ago), [{'reps': 10, 'weight': weight}] * 3)

        listing = self.client.get('/api/v1/tracking/progress/').data
        self.assertEqual(listing[0]['name'], 'Supino reto com barra')
        self.assertEqual(listing[0]['sessions'], 3)

        detail = self.client.get(f'/api/v1/tracking/progress/{self.bench.id}/').data
        self.assertEqual([p['best_weight'] for p in detail['points']], [37.5, 40, 40])
        self.assertEqual(detail['record']['weight'], 40)
        self.assertIn('42,5 kg', detail['suggestion'])

        # Não fechou as repetições da última vez: sem sugestão
        self.session(self.today, [{'reps': 10, 'weight': 40}, {'reps': 7, 'weight': 40}, {'reps': 6, 'weight': 40}])
        self.assertIsNone(self.client.get(f'/api/v1/tracking/progress/{self.bench.id}/').data['suggestion'])

    def test_weekly_goal_and_streak(self):
        self.client.patch('/api/v1/users/profile/', {'weekly_goal': 2}, format='json')
        monday = self.today - timedelta(days=self.today.weekday())
        # Duas semanas anteriores com a meta cumprida
        for week in (1, 2):
            for day in (0, 2):
                WorkoutRecord.objects.create(user=self.user, date=monday - timedelta(weeks=week) + timedelta(days=day),
                                             is_confirmed=True)
        summary = self.client.get('/api/v1/tracking/summary/').data
        self.assertEqual(summary['weekly_goal'], 2)
        self.assertEqual(summary['streak_weeks'], 2)  # semana atual ainda não quebra a sequência
        self.assertEqual(self.client.patch('/api/v1/users/profile/', {'weekly_goal': 9}, format='json').status_code, 400)


class TemplateAndCustomExerciseTests(BaseCase):
    def test_all_templates_use_library_exercises(self):
        slugs = {slug for t in TEMPLATES for _, items in t['days'].values() for slug, *_ in items}
        found = set(Exercise.objects.filter(source_id__in=slugs).values_list('source_id', flat=True))
        self.assertEqual(slugs - found, set())

    def test_apply_template_replace_and_add(self):
        PlannedExercise.objects.create(user=self.user, exercise=self.bench, day_of_week=6, sets=3, reps='10')
        listing = self.client.get('/api/v1/planning/templates/').data
        self.assertEqual(len(listing), 4)
        week = self.client.post('/api/v1/planning/templates/abc/apply/', {'mode': 'replace'}, format='json').data
        self.assertEqual([len(d['exercises']) for d in week], [6, 0, 6, 0, 6, 0, 0])
        week = self.client.post('/api/v1/planning/templates/full-body/apply/', {'mode': 'add'}, format='json').data
        self.assertEqual(len(week[0]['exercises']), 12)
        self.assertEqual(self.client.post('/api/v1/planning/templates/nada/apply/').status_code, 404)

    def test_custom_exercise_is_private_and_soft_deleted(self):
        res = self.client.post('/api/v1/exercises/', {
            'name': 'Remada no TRX', 'primary_muscle': 'Costas', 'secondary_muscles': ['Bíceps', 'Costas'],
            'equipment': 'Peso corporal', 'description': 'Segure as alças\nPuxe o peito', 'image': tiny_jpeg(),
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data['is_custom'])
        self.assertEqual(res.data['secondary_muscles'], ['Bíceps'])
        self.assertTrue(res.data['demonstration_url'].endswith('.jpg'))
        custom_id = res.data['id']

        names = [e['name'] for e in self.client.get('/api/v1/planning/library/').data]
        self.assertIn('Remada no TRX', names)
        other = APIClient()
        other.force_authenticate(User.objects.create_user(username='b@example.com', password='treino-forte-2026'))
        self.assertNotIn('Remada no TRX', [e['name'] for e in other.get('/api/v1/planning/library/').data])
        self.assertEqual(other.post('/api/v1/planning/exercises/', {
            'exercise': custom_id, 'day_of_week': 0, 'sets': 3, 'reps': '10'}, format='json').status_code, 400)
        self.assertEqual(other.delete(f'/api/v1/exercises/{custom_id}/').status_code, 404)

        self.client.post('/api/v1/planning/exercises/', {'exercise': custom_id, 'day_of_week': 0, 'sets': 3,
                                                         'reps': '10'}, format='json')
        self.assertEqual(self.client.delete(f'/api/v1/exercises/{custom_id}/').status_code, 204)
        self.assertFalse(PlannedExercise.objects.filter(exercise_id=custom_id).exists())
        self.assertTrue(Exercise.objects.filter(pk=custom_id, is_active=False).exists())
        # Carregar a biblioteca de novo não mexe em exercício de usuário
        call_command('carregar_biblioteca', stdout=StringIO())
        self.assertEqual(Exercise.objects.get(pk=custom_id).owner, self.user)


class BodyTests(BaseCase):
    def test_measurements_upsert_photo_and_profile_weight(self):
        url = '/api/v1/body/measurements/'
        res = self.client.post(url, {'date': self.today.isoformat(), 'weight': 70.5, 'waist': 80}, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        res = self.client.post(url, {'date': self.today.isoformat(), 'weight': 70.1}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(self.client.get(url).data), 1)
        self.user.refresh_from_db()
        self.assertEqual(self.user.weight, 70.1)
        self.assertEqual(self.client.post(url, {'date': self.today.isoformat(), 'waist': 5}, format='json').status_code, 400)
        self.assertEqual(self.client.post(url, {'date': (self.today + timedelta(days=1)).isoformat(), 'weight': 70},
                                          format='json').status_code, 400)

        pk = res.data['id']
        res = self.client.post(f'{url}{pk}/photo/', {'image': tiny_jpeg()}, format='json')
        self.assertTrue(res.data['photo'].endswith('.jpg'))
        self.assertEqual(self.client.delete(f'{url}{pk}/').status_code, 204)


class PasswordResetTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(username='ana@example.com', email='Ana@Example.com',
                                             password='senha-antiga-2026', first_name='Ana')
        self.client = APIClient()

    def test_reset_with_code(self):
        res = self.client.post('/api/v1/auth/password-reset/', {'email': 'ana@example.com'}, format='json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        code = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        # Pedir de novo logo em seguida não manda outro e-mail
        self.client.post('/api/v1/auth/password-reset/', {'email': 'ana@example.com'}, format='json')
        self.assertEqual(len(mail.outbox), 1)
        # E-mail sem conta responde igual
        self.assertEqual(self.client.post('/api/v1/auth/password-reset/', {'email': 'x@example.com'},
                                          format='json').status_code, 200)

        wrong = '000000' if code != '000000' else '111111'
        bad = self.client.post('/api/v1/auth/password-reset/confirm/',
                               {'email': 'ana@example.com', 'code': wrong, 'password': 'nova-senha-2026'}, format='json')
        self.assertEqual(bad.status_code, 400)
        weak = self.client.post('/api/v1/auth/password-reset/confirm/',
                                {'email': 'ana@example.com', 'code': code, 'password': '123'}, format='json')
        self.assertIn('password', weak.data)
        ok = self.client.post('/api/v1/auth/password-reset/confirm/',
                              {'email': 'ana@example.com', 'code': code, 'password': 'nova-senha-2026'}, format='json')
        self.assertEqual(ok.status_code, 200, ok.content)
        self.assertIn('access', ok.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('nova-senha-2026'))
        # Código já usado não serve de novo
        again = self.client.post('/api/v1/auth/password-reset/confirm/',
                                 {'email': 'ana@example.com', 'code': code, 'password': 'outra-senha-2026'}, format='json')
        self.assertEqual(again.status_code, 400)

    def test_too_many_attempts_blocks_code(self):
        self.client.post('/api/v1/auth/password-reset/', {'email': 'ana@example.com'}, format='json')
        code = re.search(r'\b(\d{6})\b', mail.outbox[0].body).group(1)
        wrong = '000000' if code != '000000' else '111111'
        for _ in range(5):
            self.client.post('/api/v1/auth/password-reset/confirm/',
                             {'email': 'ana@example.com', 'code': wrong, 'password': 'nova-senha-2026'}, format='json')
        res = self.client.post('/api/v1/auth/password-reset/confirm/',
                               {'email': 'ana@example.com', 'code': code, 'password': 'nova-senha-2026'}, format='json')
        self.assertEqual(res.status_code, 400)

    @override_settings(EMAIL_CONFIGURED=False)
    def test_without_email_server(self):
        res = self.client.post('/api/v1/auth/password-reset/', {'email': 'ana@example.com'}, format='json')
        self.assertEqual(res.status_code, 503)
