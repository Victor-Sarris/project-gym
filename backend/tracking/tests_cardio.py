"""Cardio: biblioteca, planejamento em tempo/distância, modo treino, evolução e mapa muscular."""
from datetime import timedelta

from exercises.models import Exercise
from planning.models import PlannedExercise
from tracking.models import PerformedExercise

from .tests_novidades import BaseCase


class CardioTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.run = Exercise.objects.get(source_id='cardio-corrida')

    def test_library_has_cardio_with_icon(self):
        library = self.client.get('/api/v1/planning/library/').data
        cardio = [e for e in library if e['is_cardio']]
        self.assertGreaterEqual(len(cardio), 10)
        names = {e['name'] for e in cardio}
        self.assertTrue({'Corrida (rua)', 'Natação', 'Bicicleta ergométrica'} <= names)
        self.assertTrue(all(e['demonstration_url'].startswith('icon:') for e in cardio))
        self.assertTrue(all(e['primary_muscle'] == 'Cardio' for e in cardio))
        self.assertFalse(next(e for e in library if e['name'] == 'Supino reto com barra')['is_cardio'])

    def test_plan_cardio_with_duration_and_distance(self):
        res = self.client.post('/api/v1/planning/exercises/', {
            'exercise': self.run.id, 'day_of_week': 1, 'duration_minutes': 40, 'distance_km': 6.5,
            'sets': 4, 'weight': 20,
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.data['duration_minutes'], 40)
        self.assertEqual(res.data['distance_km'], 6.5)
        self.assertEqual(res.data['sets'], 1)
        self.assertEqual(res.data['weight'], 0)
        self.assertEqual(res.data['reps'], '40 min')
        self.assertTrue(res.data['is_cardio'])
        # Sem distância também vale
        res = self.client.patch(f"/api/v1/planning/exercises/{res.data['id']}/",
                                {'duration_minutes': 25, 'distance_km': None}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.assertEqual(res.data['reps'], '25 min')
        self.assertIsNone(res.data['distance_km'])

    def test_strength_still_needs_reps_and_ignores_cardio_fields(self):
        res = self.client.post('/api/v1/planning/exercises/', {
            'exercise': self.bench.id, 'day_of_week': 0, 'sets': 3, 'reps': '', 'weight': 20,
        }, format='json')
        self.assertEqual(res.status_code, 400)
        res = self.client.post('/api/v1/planning/exercises/', {
            'exercise': self.bench.id, 'day_of_week': 0, 'sets': 3, 'reps': '10', 'duration_minutes': 30,
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertIsNone(res.data['duration_minutes'])

    def save_session(self, date, duration, distance=None, extra=()):
        return self.client.post('/api/v1/tracking/sessions/', {
            'date': date.isoformat(), 'duration_minutes': 60,
            'exercises': [{'exercise': self.run.id, 'duration_minutes': duration, 'distance_km': distance},
                          *extra],
        }, format='json')

    def test_session_with_cardio_and_strength(self):
        res = self.save_session(self.today, 30, 5, extra=[
            {'exercise': self.bench.id, 'sets': [{'reps': 10, 'weight': 40}]},
        ])
        self.assertEqual(res.status_code, 201, res.content)
        run = PerformedExercise.objects.get(exercise=self.run)
        self.assertEqual(run.duration_minutes, 30)
        self.assertEqual(float(run.distance_km), 5)
        self.assertEqual(run.sets.count(), 0)
        # Cardio não acende músculo; o supino acende o peito
        muscles = self.client.get('/api/v1/muscle-map/').data
        self.assertEqual(muscles['peitoral']['status'], 'trained')
        self.assertEqual(muscles['quadriceps']['status'], 'untrained')
        # Cardio sem tempo é ignorado
        self.save_session(self.today, 0)
        self.assertFalse(PerformedExercise.objects.filter(exercise=self.run).exists())

    def test_cardio_progress(self):
        self.save_session(self.today - timedelta(days=7), 30, 5)
        self.save_session(self.today - timedelta(days=3), 25)
        self.save_session(self.today, 33, 6)
        items = self.client.get('/api/v1/tracking/progress/').data
        item = next(i for i in items if i['exercise'] == self.run.id)
        self.assertTrue(item['is_cardio'])
        self.assertEqual(item['sessions'], 3)
        self.assertEqual(item['last_duration'], 33)
        self.assertEqual(item['last_distance'], 6)
        self.assertEqual(item['best_distance'], 6)

        PlannedExercise.objects.create(user=self.user, exercise=self.run, day_of_week=0, sets=1,
                                       reps='30 min', duration_minutes=30, distance_km=5)
        detail = self.client.get(f'/api/v1/tracking/progress/{self.run.id}/').data
        self.assertTrue(detail['exercise']['is_cardio'])
        self.assertEqual([p['duration'] for p in detail['points']], [30, 25, 33])
        self.assertEqual(detail['points'][0]['pace'], 6.0)
        self.assertIsNone(detail['points'][1]['pace'])
        self.assertEqual(detail['record'], {'duration': 33, 'distance': 6.0, 'date': self.today.isoformat()})
        self.assertEqual(detail['planned'], {'duration_minutes': 30, 'distance_km': 5.0})

    def test_custom_cardio_exercise_gets_icon(self):
        res = self.client.post('/api/v1/exercises/', {'name': 'Futebol', 'primary_muscle': 'Cardio'}, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data['is_cardio'])
        self.assertEqual(res.data['demonstration_url'], 'icon:heart')
