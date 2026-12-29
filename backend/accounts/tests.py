import base64
import io
import shutil
import tempfile
from datetime import timedelta

from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient

from exercises.models import Exercise
from planning.models import PlannedExercise
from tracking.models import WorkoutRecord

from .models import User

MEDIA = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=MEDIA)
class ApiFlowTests(TestCase):
    """Fluxo principal da API: cadastro, login, dados separados por usuário, mapa e calendário."""

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(MEDIA, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()
        self.bench = Exercise.objects.create(name='Supino', primary_muscle='Peito', secondary_muscles=['Tríceps'])

    def register(self, email='ana@example.com', sex='F'):
        res = self.client.post('/api/v1/auth/register/', {
            'name': 'Ana', 'email': email, 'password': 'treino-forte-2026', 'sex': sex,
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        return res.data

    def auth(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_requires_login(self):
        for url in ['/api/v1/users/profile/', '/api/v1/planning/weekly/', '/api/v1/muscle-map/']:
            self.assertEqual(self.client.get(url).status_code, 401)

    def test_register_and_login_with_email_or_username(self):
        data = self.register(email='Ana@Example.com')
        self.assertEqual(data['user']['sex'], 'F')
        self.assertEqual(data['user']['username'], 'ana@example.com')
        for login in ['ana@example.com', 'ANA@example.com']:
            res = self.client.post('/api/v1/auth/login/', {'username': login, 'password': 'treino-forte-2026'})
            self.assertEqual(res.status_code, 200)
        res = self.client.post('/api/v1/auth/login/', {'username': 'ana@example.com', 'password': 'errada'})
        self.assertEqual(res.status_code, 401)
        self.assertEqual(res.data['detail'], 'E-mail/usuário ou senha incorretos.')

    def test_register_rejects_weak_password_and_duplicate(self):
        res = self.client.post('/api/v1/auth/register/', {'name': 'X', 'email': 'x@example.com', 'password': '123'})
        self.assertEqual(res.status_code, 400)
        self.assertIn('password', res.data)
        self.register()
        res = self.client.post('/api/v1/auth/register/', {
            'name': 'Ana 2', 'email': 'ANA@example.com', 'password': 'treino-forte-2026'})
        self.assertIn('email', res.data)

    def test_users_only_see_their_own_data(self):
        ana = self.register()
        self.auth(ana['access'])
        created = self.client.post('/api/v1/planning/exercises/', {
            'exercise': self.bench.id, 'day_of_week': 0, 'sets': 3, 'reps': '10', 'weight': 40,
        }, format='json').data

        bob = self.register(email='bob@example.com', sex='M')
        self.auth(bob['access'])
        week = self.client.get('/api/v1/planning/weekly/').data
        self.assertEqual(sum(len(d['exercises']) for d in week), 0)
        pk = created['id']
        self.assertEqual(self.client.patch(f'/api/v1/planning/exercises/{pk}/', {'weight': 1}).status_code, 404)
        self.assertEqual(self.client.delete(f'/api/v1/planning/exercises/{pk}/').status_code, 404)
        self.assertEqual(self.client.post(f'/api/v1/planning/exercises/{pk}/move/', {'day_of_week': 3}).status_code, 404)

    def test_confirm_workout_and_muscle_map(self):
        ana = self.register()
        self.auth(ana['access'])
        today = timezone.localdate()
        self.client.post('/api/v1/planning/exercises/', {
            'exercise': self.bench.id, 'day_of_week': today.weekday(), 'sets': 4, 'reps': '8-10', 'weight': 20,
        }, format='json')

        res = self.client.post('/api/v1/tracking/confirm/', {'date': str(today), 'duration_minutes': 50})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data['duration_minutes'], 50)
        future = self.client.post('/api/v1/tracking/confirm/', {'date': str(today + timedelta(days=1))})
        self.assertEqual(future.status_code, 400)

        muscles = self.client.get('/api/v1/muscle-map/').data
        self.assertEqual(muscles['peitoral']['status'], 'trained')
        self.assertEqual(muscles['peitoral']['volume'], '720 kg')
        self.assertEqual(muscles['triceps']['status'], 'trained')  # músculo secundário
        self.assertEqual(muscles['costas']['status'], 'untrained')

        cal = self.client.get(f'/api/v1/tracking/calendar/?month={today.month}&year={today.year}').data
        self.assertEqual([r['date'] for r in cal], [str(today)])
        self.assertEqual(self.client.get('/api/v1/tracking/calendar/?month=13&year=2026').status_code, 400)

    def test_profile_and_avatar(self):
        ana = self.register()
        self.auth(ana['access'])
        res = self.client.patch('/api/v1/users/profile/', {'first_name': 'Ana Paula', 'height': 165, 'sex': 'M'})
        self.assertEqual((res.data['first_name'], res.data['height'], res.data['sex']), ('Ana Paula', 165, 'M'))
        self.assertEqual(self.client.patch('/api/v1/users/profile/', {'height': 10}).status_code, 400)

        buffer = io.BytesIO()
        Image.new('RGB', (900, 600), 'red').save(buffer, format='PNG')
        data_url = 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode()
        res = self.client.post('/api/v1/users/profile/avatar/', {'image': data_url}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.assertTrue(res.data['avatar'].startswith('http://testserver/media/avatars/'))
        user = User.objects.get(username='ana@example.com')
        self.assertEqual(Image.open(user.avatar.path).size, (512, 512))

        bad = self.client.post('/api/v1/users/profile/avatar/', {'image': 'data:image/png;base64,aGVsbG8='}, format='json')
        self.assertEqual(bad.status_code, 400)
        res = self.client.delete('/api/v1/users/profile/avatar/')
        self.assertIsNone(res.data['avatar'])
