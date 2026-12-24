from io import BytesIO

import pytest
from PIL import Image
from werkzeug.datastructures import FileStorage

from backend.core.config import Config
from backend.core.storage import file_url, get_s3_client, object_key
from backend.core.utilits.file_utils import remove_file_if_exists, save_file, save_image


class FakeS3Client:
    def __init__(self):
        self.objects = {}
        self.deleted = []

    def upload_fileobj(self, file_obj, bucket, key, **kwargs):
        self.objects[(bucket, key)] = (file_obj.read(), kwargs)

    def head_object(self, Bucket, Key):
        assert (Bucket, Key) in self.objects

    def delete_object(self, Bucket, Key):
        self.deleted.append((Bucket, Key))
        self.objects.pop((Bucket, Key), None)

    def generate_presigned_url(self, operation, Params, ExpiresIn):
        return f"https://signed.example/{Params['Bucket']}/{Params['Key']}?expires={ExpiresIn}"


def configure_s3(monkeypatch, client):
    monkeypatch.setattr(Config, "STORAGE_BACKEND", "s3")
    monkeypatch.setattr(Config, "S3_BUCKET", "test-bucket")
    monkeypatch.setattr(Config, "S3_KEY_PREFIX", "ukno")
    monkeypatch.setattr(Config, "S3_PUBLIC_BASE_URL", "")
    monkeypatch.setattr(Config, "S3_PRESIGNED_URL_EXPIRES", 900)
    get_s3_client.cache_clear()
    monkeypatch.setattr("backend.core.storage.get_s3_client", lambda: client)


def test_s3_image_upload_and_delete(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)
    image = FileStorage(
        stream=BytesIO(b"\xff\xd8\xffimage-bytes"),
        filename="photo.jpg",
        content_type="image/jpeg",
    )

    saved_path = save_image(image, "news")

    assert saved_path.startswith("media/uploads/news/photo_")
    key = object_key(saved_path)
    body, kwargs = client.objects[("test-bucket", key)]
    assert body == b"\xff\xd8\xffimage-bytes"
    assert kwargs == {"ExtraArgs": {"ContentType": "image/jpeg", "CacheControl": "private, max-age=86400"}}

    remove_file_if_exists(saved_path)

    assert client.deleted == [("test-bucket", key)]
    assert ("test-bucket", key) not in client.objects


def test_s3_photo_resized_and_rotated(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)
    source = BytesIO()
    exif = Image.Exif()
    exif[274] = 6
    Image.new("RGB", (3000, 1500), "blue").save(source, "JPEG", exif=exif)
    upload = FileStorage(source, filename="Фото.jpg", content_type="image/jpeg")

    path = save_image(upload, "news")
    body, kwargs = client.objects[("test-bucket", object_key(path))]
    assert path.endswith(".webp")
    assert kwargs == {"ExtraArgs": {"ContentType": "image/webp", "CacheControl": "private, max-age=86400"}}
    assert len(body) < len(source.getvalue())
    with Image.open(BytesIO(body)) as photo:
        assert photo.format == "WEBP"
        assert photo.size == (960, 1920)


def test_local_png_preserves_transparency(tmp_path, monkeypatch):
    monkeypatch.setattr(Config, "STORAGE_BACKEND", "local")
    monkeypatch.setattr(Config, "PROJECT_ROOT", str(tmp_path))
    monkeypatch.setattr(Config, "UPLOAD_FOLDER", "media/uploads")
    source = BytesIO()
    logo = Image.new("RGBA", (256, 128), (255, 0, 0, 128))
    logo.save(source, "PNG", compress_level=0)
    upload = FileStorage(source, filename="logo.png", content_type="image/png")

    path = save_image(upload, "partner_photos")
    with Image.open(tmp_path / path) as photo:
        assert photo.format == "WEBP"
        assert photo.size == logo.size
        assert photo.getchannel("A").getextrema() == (128, 128)


def test_image_upload_rejects_spoofed_content_type(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)
    image = FileStorage(
        stream=BytesIO(b"<script>alert('xss')</script>"),
        filename="attack.jpg",
        content_type="image/jpeg",
    )

    with pytest.raises(ValueError, match="не соответствует"):
        save_image(image, "news")

    assert client.objects == {}


@pytest.mark.parametrize("filename", ["Фото.jpg", "фото сотрудника.JPG", "伙伴.jpg", "📷.jpg", "photo.jpg"])
@pytest.mark.parametrize("backend", ["local", "s3"])
def test_image_names_preserve_extension_and_content(tmp_path, monkeypatch, filename, backend):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)
    monkeypatch.setattr(Config, "STORAGE_BACKEND", backend)
    monkeypatch.setattr(Config, "PROJECT_ROOT", str(tmp_path))
    monkeypatch.setattr(Config, "UPLOAD_FOLDER", "media/uploads")
    body = b"\xff\xd8\xffimage-bytes"
    image = FileStorage(stream=BytesIO(body), filename=filename, content_type="image/jpeg")

    path = save_image(image, "team_photos")

    assert path.endswith(".jpg")
    assert path.isascii()
    if backend == "local":
        assert (tmp_path / path).read_bytes() == body
    else:
        assert client.objects[("test-bucket", object_key(path))] == (
            body, {"ExtraArgs": {"ContentType": "image/jpeg", "CacheControl": "private, max-age=86400"}},
        )


def test_s3_document_upload_preserves_bytes_and_content_type(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)
    document = FileStorage(stream=BytesIO(b"document-bytes"), filename="document.pdf", content_type="application/pdf")

    saved_path = save_file(document, "requisites")

    assert saved_path.startswith("media/uploads/requisites/document_")
    assert client.objects[("test-bucket", object_key(saved_path))] == (
        b"document-bytes", {"ExtraArgs": {"ContentType": "application/pdf"}},
    )


@pytest.mark.parametrize("save, filename, body, content_type", [
    (save_image, "photo.jpg", b"\xff\xd8\xffimage-bytes", "image/jpeg"),
    (save_file, "document.pdf", b"document-bytes", "application/pdf"),
])
def test_local_upload_preserves_bytes_and_unique_paths(tmp_path, monkeypatch, save, filename, body, content_type):
    monkeypatch.setattr(Config, "STORAGE_BACKEND", "local")
    monkeypatch.setattr(Config, "PROJECT_ROOT", str(tmp_path))
    monkeypatch.setattr(Config, "UPLOAD_FOLDER", "media/uploads")

    paths = [save(FileStorage(stream=BytesIO(body), filename=filename, content_type=content_type), "test")
             for _ in range(2)]

    assert paths[0] != paths[1]
    for path in paths:
        assert path.startswith("media/uploads/test/")
        assert (tmp_path / path).read_bytes() == body


def test_s3_file_url_is_presigned(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)

    url = file_url("news/example.jpg")

    assert url == "https://signed.example/test-bucket/ukno/news/example.jpg?expires=900"


def test_external_url_is_not_deleted_from_bucket(monkeypatch):
    client = FakeS3Client()
    configure_s3(monkeypatch, client)

    remove_file_if_exists("https://cdn.example/external.jpg")

    assert client.deleted == []
