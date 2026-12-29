from unittest import mock

from django.core.files.base import ContentFile
from django.test import SimpleTestCase

from config.storage import VercelBlobStorage


class FakeBlob:
    """Imita o vercel.blob.sync para testar sem internet."""

    def __init__(self):
        self.files = {}

    def put_blob(self, pathname, body, *, access, content_type=None, allow_overwrite=False, **kw):
        url = f'https://loja.{access}.blob.vercel-storage.com/{pathname}'
        self.files[url] = (bytes(body), content_type)
        return mock.Mock(url=url, pathname=pathname)

    def delete_blob(self, target):
        self.files.pop(target, None)

    def head_blob(self, target):
        return mock.Mock(size=len(self.files[target][0]))


class VercelBlobStorageTests(SimpleTestCase):
    def test_salva_retorna_url_publica_e_apaga(self):
        fake = FakeBlob()
        with mock.patch('config.storage._blob', return_value=fake):
            storage = VercelBlobStorage(access='public')
            name = storage.save('avatars/1-abc.jpg', ContentFile(b'jpeg-bytes'))

            self.assertEqual(name, 'https://loja.public.blob.vercel-storage.com/avatars/1-abc.jpg')
            self.assertEqual(storage.url(name), name)
            self.assertEqual(fake.files[name], (b'jpeg-bytes', 'image/jpeg'))
            self.assertEqual(storage.size(name), 10)

            storage.delete(name)
            self.assertEqual(fake.files, {})

    def test_arquivo_antigo_em_disco_usa_media_url(self):
        self.assertEqual(VercelBlobStorage().url('avatars/velho.jpg'), '/media/avatars/velho.jpg')
