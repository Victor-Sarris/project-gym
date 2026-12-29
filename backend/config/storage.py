"""Guarda os arquivos enviados (fotos de perfil) no Vercel Blob.

O nome salvo no banco é a URL pública do arquivo, então o app consegue
mostrar a imagem direto, sem passar pelo Django.
"""
import mimetypes

from django.conf import settings
from django.core.files.storage import Storage
from django.utils.deconstruct import deconstructible


def _blob():
    # Importa só quando precisa: em desenvolvimento o pacote nem é usado
    from vercel.blob import sync as blob
    return blob


@deconstructible
class VercelBlobStorage(Storage):
    def __init__(self, access=None):
        self.access = access or getattr(settings, 'BLOB_ACCESS', 'public')

    def _save(self, name, content):
        if hasattr(content, 'seek'):
            content.seek(0)
        data = content.read()
        content_type = getattr(content, 'content_type', None) or mimetypes.guess_type(name)[0]
        result = _blob().put_blob(
            name.replace('\\', '/'),
            data,
            access=self.access,
            content_type=content_type,
            allow_overwrite=True,
        )
        return result.url

    def url(self, name):
        if name.startswith(('https://', 'http://')):
            return name
        # Arquivo antigo, salvo em disco antes da mudança
        return settings.MEDIA_URL + name

    def delete(self, name):
        if name and name.startswith('https://'):
            _blob().delete_blob(name)

    def exists(self, name):
        # Os nomes já são únicos (id do usuário + sufixo aleatório)
        return False

    def size(self, name):
        return _blob().head_blob(name).size
