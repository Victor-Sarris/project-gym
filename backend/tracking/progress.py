"""Contas da evolução por exercício e da meta semanal."""
import re
from datetime import timedelta

from django.utils import timezone

WEIGHT_STEP = 2.5  # kg a mais quando a pessoa fecha todas as séries


def target_reps(reps_text):
    """'8-12' -> 12 (topo da faixa); '10' -> 10; sem número -> None."""
    numbers = [int(n) for n in re.findall(r'\d+', reps_text or '')]
    return max(numbers) if numbers else None


def estimated_1rm(weight, reps):
    # Fórmula de Epley: só para comparar dias diferentes, não é um teste de carga máxima
    return round(weight * (1 + reps / 30), 1) if weight and reps else 0


def session_points(performed_list):
    """Lista de PerformedExercise (com sets) -> um ponto por dia para o gráfico."""
    points = []
    for pe in performed_list:
        sets = [(int(s.reps), float(s.weight)) for s in pe.sets.all()]
        if not sets:
            continue
        best_reps, best_weight = max(sets, key=lambda rw: (rw[1], rw[0]))
        points.append({
            'date': pe.workout_record.date.isoformat(),
            'best_weight': best_weight,
            'best_reps': best_reps,
            'volume': round(sum(r * w for r, w in sets), 1),
            'total_reps': sum(r for r, _ in sets),
            'est_1rm': max(estimated_1rm(w, r) for r, w in sets),
            'sets': [{'reps': r, 'weight': w} for r, w in sets],
        })
    return points


def timed_points(performed_list):
    """Isometria: cada série guarda os segundos em "reps". Um ponto por dia com o maior tempo segurado."""
    points = []
    for pe in performed_list:
        sets = [(int(s.reps), float(s.weight)) for s in pe.sets.all()]
        if not sets:
            continue
        points.append({
            'date': pe.workout_record.date.isoformat(),
            'best_time': max(r for r, _ in sets),
            'total_time': sum(r for r, _ in sets),
            'extra_weight': max(w for _, w in sets),
            'sets': [{'seconds': r, 'weight': w} for r, w in sets],
        })
    return points


def timed_suggestion(points, planned):
    """Duas vezes seguidas segurando o tempo do plano em todas as séries: sugere segurar mais."""
    if not planned or len(points) < 2:
        return None
    goal = target_reps(planned.reps)
    if not goal:
        return None
    if not all(len(p['sets']) >= planned.sets and all(s['seconds'] >= goal for s in p['sets'][:planned.sets])
               for p in points[-2:]):
        return None
    return f'Você segurou {planned.sets}×{goal}s nas duas últimas vezes. Tente {goal + max(5, round(goal * 0.15 / 5) * 5)}s no próximo treino.'


def cardio_points(performed_list):
    """Cardio: um ponto por dia com tempo, distância e ritmo (min/km)."""
    points = []
    for pe in performed_list:
        if not pe.duration_minutes:
            continue
        distance = float(pe.distance_km) if pe.distance_km else None
        points.append({
            'date': pe.workout_record.date.isoformat(),
            'duration': pe.duration_minutes,
            'distance': distance,
            # minutos por km (ex: 5.5 = 5:30/km); só com distância
            'pace': round(pe.duration_minutes / distance, 2) if distance else None,
        })
    return points


def cardio_record(points):
    """Maior distância; sem distância anotada, o treino mais longo."""
    with_distance = [p for p in points if p['distance']]
    if with_distance:
        best = max(with_distance, key=lambda p: (p['distance'], -p['duration']))
    elif points:
        best = max(points, key=lambda p: p['duration'])
    else:
        return None
    return {'duration': best['duration'], 'distance': best['distance'], 'date': best['date']}


def suggestion(points, planned):
    """Sugere subir a carga quando as duas últimas vezes bateram as repetições do plano em todas as séries."""
    if not planned or len(points) < 2:
        return None
    goal = target_reps(planned.reps)
    if not goal:
        return None
    last_two = points[-2:]
    done_all = all(
        len(p['sets']) >= planned.sets and all(s['reps'] >= goal for s in p['sets'][:planned.sets])
        for p in last_two
    )
    if not done_all:
        return None
    current = last_two[-1]['best_weight']
    if current <= 0:
        return f'Você fechou {planned.sets}×{goal} nas duas últimas vezes. Tente algumas repetições a mais.'
    next_weight = current + WEIGHT_STEP
    shown = f'{next_weight:g}'.replace('.', ',')
    return f'Você fechou {planned.sets}×{goal} nas duas últimas vezes. Tente {shown} kg no próximo treino.'


def week_start(day):
    return day - timedelta(days=day.weekday())


def streak_summary(dates, goal):
    """Treinos nesta semana e quantas semanas seguidas a meta foi cumprida.

    A semana atual só entra na sequência depois de cumprida; enquanto isso ela não quebra a sequência.
    """
    today = timezone.localdate()
    current = week_start(today)
    per_week = {}
    for d in dates:
        per_week[week_start(d)] = per_week.get(week_start(d), 0) + 1

    this_week = per_week.get(current, 0)
    streak = 1 if this_week >= goal else 0
    week = current - timedelta(days=7)
    while per_week.get(week, 0) >= goal:
        streak += 1
        week -= timedelta(days=7)

    # Melhor sequência de todas
    best, run, previous = 0, 0, None
    for w in sorted(k for k, v in per_week.items() if v >= goal):
        run = run + 1 if previous and w - previous == timedelta(days=7) else 1
        best = max(best, run)
        previous = w
    return {'weekly_goal': goal, 'this_week': this_week, 'streak_weeks': streak, 'best_streak_weeks': max(best, streak)}
