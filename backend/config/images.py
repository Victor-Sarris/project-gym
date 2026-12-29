"""Fotos enviadas pelo app como data URL em base64 (igual no celular e na web)."""
import base64
import binascii
import io

from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

MAX_IMAGE_BYTES = 8 * 1024 * 1024


def decode_image(data_url, field='image'):
    """Data URL/base64 -> imagem RGB já girada conforme o EXIF. Erros viram 400 em português."""
    data = data_url or ''
    if ';base64,' in data:
        data = data.split(';base64,', 1)[1]
    try:
        raw = base64.b64decode(data, validate=True)
    except (binascii.Error, ValueError):
        raise ValidationError({field: ['Imagem inválida.']})
    if not raw:
        raise ValidationError({field: ['Envie uma imagem.']})
    if len(raw) > MAX_IMAGE_BYTES:
        raise ValidationError({field: ['A imagem deve ter no máximo 8 MB.']})
    try:
        image = Image.open(io.BytesIO(raw))
        return ImageOps.exif_transpose(image).convert('RGB')
    except (UnidentifiedImageError, OSError):
        raise ValidationError({field: ['Não foi possível ler essa imagem.']})


def to_jpeg(image, quality=85):
    output = io.BytesIO()
    image.save(output, format='JPEG', quality=quality)
    return output.getvalue()


def square_jpeg(data_url, size=512):
    """Recorta no centro e deixa quadrada (foto de perfil)."""
    return to_jpeg(ImageOps.fit(decode_image(data_url), (size, size)))


def fitted_jpeg(data_url, max_size=(900, 1200)):
    """Reduz mantendo a proporção (fotos de exercício e de progresso)."""
    image = decode_image(data_url)
    image.thumbnail(max_size)
    return to_jpeg(image, quality=82)
