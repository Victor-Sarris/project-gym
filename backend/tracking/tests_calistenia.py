"""Calistenia: exercícios por tempo (isometria), evolução em segundos e o treino pronto."""
from datetime import timedelta

from exercises.models import Exercise
from planning.models import PlannedExercise

from .tests_novidades import BaseCase


class CalisthenicsTests(BaseCase):
    def setUp(self):
        super().setUp()
        self.plank = Exercise.objects.get(source_id='plank')

    def test_library_has_calisthenics_and_timed_flag(self):
        library = {e['name']: e for e in self.client.get('/api/v1/planning/library/').data}
        for name in ['Agachamento pistola (pistol)', 'L-sit nas paralelas', 'Dragon flag', 'Flexão nórdica',
                     'Parada de mão na parede', 'Elevação pélvica com barra']:
            self.assertIn(name, library)
            self.assertTrue(library[name]['demonstration_url'].endswith('.gif'), name)
        self.assertTrue(library['Prancha']['is_timed'])
        self.assertTrue(library['Prancha lateral']['is_timed'])
        self.assertFalse(library['Dragon flag']['is_timed'])

    def save(self, date, seconds, weight=0):
        return self.client.post('/api/v1/tracking/sessions/', {
            'date': date.isoformat(), 'duration_minutes': 20,
            'exercises': [{'exercise': self.plank.id, 'sets': [{'reps': s, 'weight': weight} for s in seconds]}],
        }, format='json')

    def test_timed_progress_and_suggestion(self):
        PlannedExercise.objects.create(user=self.user, exercise=self.plank, day_of_week=0, sets=3, reps='30s')
        self.assertEqual(self.save(self.today - timedelta(days=4), [30, 32, 30]).status_code, 201)
        self.assertEqual(self.save(self.today, [45, 40, 35]).status_code, 201)
        item = next(i for i in self.client.get('/api/v1/tracking/progress/').data if i['exercise'] == self.plank.id)
        self.assertTrue(item['is_timed'])
        self.assertEqual((item['last_time'], item['best_time']), (45, 45))
        detail = self.client.get(f'/api/v1/tracking/progress/{self.plank.id}/').data
        self.assertTrue(detail['exercise']['is_timed'])
        self.assertEqual([p['best_time'] for p in detail['points']], [32, 45])
        self.assertEqual(detail['points'][1]['total_time'], 120)
        self.assertEqual(detail['record']['seconds'], 45)
        self.assertEqual(detail['suggestion'], 'Você segurou 3×30s nas duas últimas vezes. Tente 35s no próximo treino.')

    def test_long_hold_is_accepted(self):
        self.assertEqual(self.save(self.today, [180]).status_code, 201)

    def test_calisthenics_template(self):
        week = self.client.post('/api/v1/planning/templates/calistenia/apply/', {'mode': 'replace'}, format='json').data
        self.assertEqual([len(d['exercises']) for d in week], [6, 0, 6, 0, 6, 0, 0])
        plank = next(e for e in week[0]['exercises'] if e['name'] == 'Prancha')
        self.assertTrue(plank['is_timed'])
        self.assertEqual(plank['reps'], '30s')

    def test_custom_timed_exercise(self):
        res = self.client.post('/api/v1/exercises/', {'name': 'Bandeira humana', 'primary_muscle': 'Abdômen',
                                                      'measure': 'time'}, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertTrue(res.data['is_timed'])
