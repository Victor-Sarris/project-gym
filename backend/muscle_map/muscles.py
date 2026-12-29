import unicodedata

# Chave usada pelo app (mapa muscular) -> nome exibido no cartão
MUSCLE_GROUPS = {
    "peitoral": "PEITORAL",
    "ombros": "DELTOIDES (OMBROS)",
    "biceps": "BÍCEPS",
    "triceps": "TRÍCEPS",
    "antebracos": "ANTEBRAÇOS",
    "abdomen": "ABDÔMEN E OBLÍQUOS",
    "trapezio": "TRAPÉZIO",
    "costas": "DORSAL (COSTAS)",
    "lombar": "LOMBAR",
    "gluteos": "GLÚTEOS",
    "quadriceps": "QUADRÍCEPS",
    "adutores": "ADUTORES",
    "posterior_coxa": "POSTERIOR DE COXA",
    "panturrilhas": "PANTURRILHAS",
}

# Ordem importa: "biceps femoral" é posterior de coxa, "antebraço" não é bíceps
_RULES = [
    (("femoral", "posterior", "isquio"), "posterior_coxa"),
    (("antebra",), "antebracos"),
    (("trap",), "trapezio"),
    (("lombar", "eretor"), "lombar"),
    (("peit", "peito"), "peitoral"),
    (("cost", "dorsal"), "costas"),
    (("ombro", "delto"), "ombros"),
    (("bic",), "biceps"),
    (("tric",), "triceps"),
    (("adut",), "adutores"),
    (("glut",), "gluteos"),
    (("pantur", "gastro", "soleo"), "panturrilhas"),
    (("quadri", "perna"), "quadriceps"),
    (("abdom", "obliq", "core"), "abdomen"),
]


def strip_accents(text):
    # "Bíceps" -> "Biceps", para a comparação não depender de acento
    return ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c))


def muscle_key(name):
    """Nome livre do músculo (ex: "Peito", "bíceps") -> chave do mapa, ou None."""
    m = strip_accents(str(name or '')).lower()
    for words, key in _RULES:
        if any(word in m for word in words):
            return key
    return None
