"""Treinos prontos: preenchem a semana com exercícios da biblioteca (ids de biblioteca.json).

Cada exercício: (id na biblioteca, séries, repetições, descanso).
Dias: 0 = segunda ... 6 = domingo.
"""

GRANDE = '2 min'  # descanso dos exercícios pesados, que vêm primeiro
MEDIO = '90s'
CURTO = '1 min'

FULL_A = [
    ('barbell-squat', 3, '8-10', GRANDE),
    ('bench-press', 3, '8-10', GRANDE),
    ('seated-cable-rows', 3, '10-12', MEDIO),
    ('dumbbell-shoulder-press', 3, '10-12', MEDIO),
    ('romanian-dead-lift', 3, '10-12', MEDIO),
    ('crunches', 3, '15', CURTO),
]
FULL_B = [
    ('leg-press', 3, '10-12', GRANDE),
    ('dumbbell-incline-bench-press', 3, '10-12', MEDIO),
    ('wide-grip-lat-pull-down', 3, '10-12', MEDIO),
    ('lateral-dumbbell-raises', 3, '12-15', CURTO),
    ('lying-leg-curl-machine', 3, '10-12', MEDIO),
    ('side-plank', 3, '30s', CURTO),
]

UPPER_A = [
    ('bench-press', 4, '6-8', GRANDE),
    ('seated-cable-rows', 4, '8-10', GRANDE),
    ('dumbbell-shoulder-press', 3, '8-10', MEDIO),
    ('wide-grip-lat-pull-down', 3, '10-12', MEDIO),
    ('biceps-curls-with-barbell', 3, '10-12', CURTO),
    ('triceps-pushdown-with-rope-and-cable', 3, '10-12', CURTO),
]
LOWER_A = [
    ('barbell-squat', 4, '6-8', GRANDE),
    ('romanian-dead-lift', 3, '8-10', GRANDE),
    ('leg-extensions', 3, '12-15', MEDIO),
    ('lying-leg-curl-machine', 3, '10-12', MEDIO),
    ('standing-calf-raises-using-machine', 4, '12-15', CURTO),
    ('crunches', 3, '15', CURTO),
]
UPPER_B = [
    ('dumbbell-incline-bench-press', 4, '8-10', GRANDE),
    ('pull-ups', 4, '6-10', GRANDE),
    ('arnold-press', 3, '10-12', MEDIO),
    ('reverse-grips-bent-over-barbell-rows', 3, '8-10', MEDIO),
    ('biceps-hammer-curl-with-dumbbell', 3, '10-12', CURTO),
    ('lying-triceps-press-with-barbell', 3, '10-12', CURTO),
]
LOWER_B = [
    ('leg-press', 4, '10-12', GRANDE),
    ('dumbbell-lunges', 3, '10-12', MEDIO),
    ('seated-leg-curl', 3, '10-12', MEDIO),
    ('bridging', 3, '12-15', MEDIO),
    ('seated-calf-raise-using-machine', 4, '12-15', CURTO),
    ('flat-bench-leg-raises', 3, '12-15', CURTO),
]

ABC_A = [
    ('bench-press', 4, '8-10', GRANDE),
    ('incline-dumbbell-flys', 3, '10-12', MEDIO),
    ('dumbbell-shoulder-press', 3, '10-12', MEDIO),
    ('lateral-dumbbell-raises', 3, '12-15', CURTO),
    ('triceps-pushdown-with-cable', 3, '10-12', CURTO),
    ('lying-triceps-press-with-barbell', 3, '10-12', CURTO),
]
ABC_B = [
    ('wide-grip-lat-pull-down', 4, '8-10', GRANDE),
    ('seated-cable-rows', 3, '10-12', MEDIO),
    ('reverse-grips-bent-over-barbell-rows', 3, '8-10', MEDIO),
    ('lying-rear-lateral-raise', 3, '12-15', CURTO),
    ('biceps-curls-with-barbell', 3, '10-12', CURTO),
    ('biceps-hammer-curl-with-dumbbell', 3, '10-12', CURTO),
]
ABC_C = [
    ('barbell-squat', 4, '8-10', GRANDE),
    ('leg-press', 3, '10-12', GRANDE),
    ('leg-extensions', 3, '12-15', MEDIO),
    ('lying-leg-curl-machine', 3, '10-12', MEDIO),
    ('romanian-dead-lift', 3, '10-12', MEDIO),
    ('standing-calf-raises-using-machine', 4, '12-15', CURTO),
]

PUSH = [
    ('bench-press', 4, '6-8', GRANDE),
    ('dumbbell-incline-bench-press', 3, '8-10', GRANDE),
    ('barbell-shoulder-press', 3, '8-10', MEDIO),
    ('lateral-dumbbell-raises', 3, '12-15', CURTO),
    ('cable-crossover', 3, '12-15', CURTO),
    ('triceps-pushdown-with-rope-and-cable', 3, '10-12', CURTO),
]
PULL = [
    ('pull-ups', 4, '6-10', GRANDE),
    ('seated-cable-rows', 3, '8-10', GRANDE),
    ('wide-grip-lat-pull-down', 3, '10-12', MEDIO),
    ('lying-rear-lateral-raise', 3, '12-15', CURTO),
    ('barbell-shrugs', 3, '12-15', CURTO),
    ('biceps-curls-with-barbell', 3, '10-12', CURTO),
]
LEGS = [
    ('barbell-squat', 4, '6-8', GRANDE),
    ('romanian-dead-lift', 3, '8-10', GRANDE),
    ('leg-press', 3, '10-12', MEDIO),
    ('lying-leg-curl-machine', 3, '10-12', MEDIO),
    ('standing-calf-raises-using-machine', 4, '12-15', CURTO),
    ('crunches', 3, '15', CURTO),
]

# Calistenia: só barra fixa, paralelas e o peso do corpo
CALIS_A = [
    ('pull-ups', 3, '5-8', GRANDE),
    ('chest-dips', 3, '6-10', GRANDE),
    ('bulgarian-split-squat', 3, '10-12', MEDIO),
    ('pike-push-up', 3, '8-10', MEDIO),
    ('hanging-leg-raise', 3, '8-12', CURTO),
    ('plank', 3, '30s', CURTO),
]
CALIS_B = [
    ('body-row', 3, '8-12', GRANDE),
    ('push-ups', 3, '10-15', MEDIO),
    ('chin-ups', 3, '5-8', GRANDE),
    ('decline-push-up', 3, '8-12', MEDIO),
    ('single-leg-calf-raise', 3, '12-15', CURTO),
    ('hollow-body-hold', 3, '20s', CURTO),
]

TEMPLATES = [
    {
        'id': 'full-body',
        'name': 'Corpo inteiro',
        'level': 'Iniciante',
        'description': 'O corpo todo em cada treino, alternando dois treinos (A e B). Bom para começar ou para quem tem pouco tempo.',
        'days': {0: ('Treino A', FULL_A), 2: ('Treino B', FULL_B), 4: ('Treino A', FULL_A)},
    },
    {
        'id': 'abc',
        'name': 'ABC',
        'level': 'Intermediário',
        'description': 'A: peito, ombros e tríceps. B: costas e bíceps. C: pernas.',
        'days': {0: ('A · Peito, ombros e tríceps', ABC_A), 2: ('B · Costas e bíceps', ABC_B), 4: ('C · Pernas', ABC_C)},
    },
    {
        'id': 'upper-lower',
        'name': 'Superior / Inferior',
        'level': 'Intermediário',
        'description': 'Dois treinos de parte de cima e dois de pernas. Cada músculo treina duas vezes por semana.',
        'days': {
            0: ('Superior A', UPPER_A), 1: ('Inferior A', LOWER_A),
            3: ('Superior B', UPPER_B), 4: ('Inferior B', LOWER_B),
        },
    },
    {
        'id': 'push-pull-legs',
        'name': 'Empurrar / Puxar / Pernas',
        'level': 'Avançado',
        'description': 'Push/Pull/Legs duas vezes por semana: empurrar (peito, ombros, tríceps), puxar (costas, bíceps) e pernas.',
        'days': {
            0: ('Empurrar', PUSH), 1: ('Puxar', PULL), 2: ('Pernas', LEGS),
            3: ('Empurrar', PUSH), 4: ('Puxar', PULL), 5: ('Pernas', LEGS),
        },
    },
]

TEMPLATES.append({
    'id': 'calistenia',
    'name': 'Calistenia',
    'level': 'Iniciante',
    'description': 'Só barra fixa, paralelas e o peso do corpo: dá para fazer em casa ou na praça. Dois treinos (A e B) alternados.',
    'days': {0: ('Calistenia A', CALIS_A), 2: ('Calistenia B', CALIS_B), 4: ('Calistenia A', CALIS_A)},
})

TEMPLATES_BY_ID = {t['id']: t for t in TEMPLATES}
