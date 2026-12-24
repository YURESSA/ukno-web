import os
import uuid
from datetime import datetime, timedelta
from io import BytesIO
from typing import List, Dict

from ics import Calendar, Event
from openpyxl import Workbook
from openpyxl.utils import get_column_letter
from PIL import Image, ImageOps
from werkzeug.datastructures import FileStorage
from werkzeug.utils import secure_filename

from backend.core import Config
from backend.core.errors import ValidationError
from backend.core.storage import delete as delete_from_s3
from backend.core.storage import upload as upload_to_s3
from backend.core.storage import uses_s3


IMAGE_SIGNATURES = {
    ".jpg": ("image/jpeg", lambda header: header.startswith(b"\xff\xd8\xff")),
    ".jpeg": ("image/jpeg", lambda header: header.startswith(b"\xff\xd8\xff")),
    ".png": ("image/png", lambda header: header.startswith(b"\x89PNG\r\n\x1a\n")),
    ".gif": ("image/gif", lambda header: header.startswith((b"GIF87a", b"GIF89a"))),
    ".webp": ("image/webp", lambda header: header.startswith(b"RIFF") and header[8:12] == b"WEBP"),
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_PHOTO_EDGE = 1920
MIN_OPTIMIZE_BYTES = 64 * 1024


def validate_image_upload(file: FileStorage) -> None:
    """Check upload metadata before saving, preserving service error messages."""
    if not file.content_type.startswith("image/"):
        raise ValidationError('Файл должен быть изображением')

    file.seek(0, os.SEEK_END)
    size = file.tell()
    file.seek(0)
    if size > MAX_IMAGE_BYTES:
        raise ValidationError('Размер файла не должен превышать 5 MB')


def _upload_name_parts(filename: str) -> tuple[str, str]:
    # Preserve the extension before secure_filename removes Cyrillic characters.
    name, extension = os.path.splitext(filename.replace("\\", "/").rsplit("/", 1)[-1])
    safe_extension = f".{secure_filename(extension[1:]).lower()}" if extension else ""
    return secure_filename(name) or "file", safe_extension


def _validate_image(file: FileStorage) -> str:
    """Validate extension, size and magic bytes instead of trusting Content-Type."""
    _, extension = _upload_name_parts(file.filename or "")
    configured_extensions = {f".{item.strip().lower()}" for item in Config.ALLOWED_EXTENSIONS}
    if extension not in configured_extensions or extension not in IMAGE_SIGNATURES:
        raise ValidationError("Недопустимый формат изображения")

    file.stream.seek(0, os.SEEK_END)
    size = file.stream.tell()
    file.stream.seek(0)
    if size <= 0 or size > MAX_IMAGE_BYTES:
        raise ValidationError("Размер изображения должен быть от 1 байта до 5 МБ")

    header = file.stream.read(16)
    file.stream.seek(0)
    mime_type, matcher = IMAGE_SIGNATURES[extension]
    if not matcher(header):
        raise ValidationError("Содержимое файла не соответствует формату изображения")
    return mime_type


def _unique_upload_path(file: FileStorage, subfolder: str = "") -> tuple[str, str]:
    name, ext = _upload_name_parts(file.filename or "")
    filename = f"{name}_{uuid.uuid4().hex}{ext}"
    relative_path = os.path.join('media', 'uploads', subfolder, filename).replace("\\", "/")
    return filename, relative_path


def _optimized_photo(file: FileStorage, mime_type: str) -> FileStorage | None:
    """Keep small files, animations and originals that compress better than WebP."""
    if mime_type == "image/gif":
        return None
    size = file.stream.seek(0, os.SEEK_END)
    file.stream.seek(0)
    if size < MIN_OPTIMIZE_BYTES:
        return None

    output = BytesIO()
    try:
        with Image.open(file.stream, formats=("JPEG", "PNG", "WEBP")) as image:
            if getattr(image, "is_animated", False) or image.width * image.height > 32_000_000:
                return None
            if mime_type == "image/webp" and max(image.size) <= MAX_PHOTO_EDGE:
                return None
            if image.mode in ("P", "1") or "transparency" in image.info:
                image = image.convert("RGBA")
            image.thumbnail((MAX_PHOTO_EDGE, MAX_PHOTO_EDGE), Image.Resampling.LANCZOS)
            ImageOps.exif_transpose(image, in_place=True)
            image.save(output, "WEBP", quality=85, icc_profile=image.info.get("icc_profile", b""))
    except (OSError, ValueError, Image.DecompressionBombError):
        return None
    finally:
        file.stream.seek(0)

    if output.tell() >= size:
        return None
    output.seek(0)
    name, _ = _upload_name_parts(file.filename)
    return FileStorage(output, filename=f"{name}.webp", content_type="image/webp")


def save_image(file: FileStorage, subfolder: str = "") -> str:
    """
    Сохраняет загруженное изображение в указанную папку проекта и возвращает относительный путь.

    :param file: объект загруженного файла (FileStorage)
    :param subfolder: подкаталог внутри папки загрузок
    :return: относительный путь к сохранённому файлу (например, 'media/uploads/news/filename.png')
    """
    mime_type = _validate_image(file)
    optimized = _optimized_photo(file, mime_type)
    if optimized is not None:
        return _save_upload(optimized, subfolder, optimized.content_type)
    return _save_upload(file, subfolder, mime_type)


def _save_upload(file: FileStorage, subfolder: str, content_type: str) -> str:
    """Store an upload locally or in S3 using a unique relative path."""
    filename, relative_path = _unique_upload_path(file, subfolder)
    if uses_s3():
        upload_to_s3(file.stream, relative_path, content_type)
        return relative_path

    folder_path = os.path.join(Config.PROJECT_ROOT, Config.UPLOAD_FOLDER, subfolder)
    os.makedirs(folder_path, exist_ok=True)
    file.save(os.path.join(folder_path, filename))
    return relative_path


def remove_file_if_exists(file_path: str) -> None:
    """
    Удаляет файл, если он существует.

    :param file_path: путь к файлу
    """
    if uses_s3():
        delete_from_s3(file_path)
        return

    absolute_path = file_path
    if not os.path.isabs(absolute_path):
        absolute_path = os.path.join(Config.PROJECT_ROOT, file_path)
    if os.path.exists(absolute_path):
        try:
            os.remove(absolute_path)
        except Exception as e:
            print(f"Ошибка при удалении файла {absolute_path}: {e}")


def format_datetime(value: datetime) -> str:
    """
    Форматирует datetime в строку "дд.мм.гггг чч:мм".

    :param value: объект datetime
    :return: строковое представление даты и времени
    """
    if isinstance(value, datetime):
        return value.strftime('%d.%m.%Y %H:%M')
    return str(value)


def generate_reservations_csv(reservations: List[Dict]) -> bytes:
    """
    Генерирует Excel-файл с отменёнными бронированиями.

    :param reservations: список словарей с данными бронирований
    :return: байты Excel-файла
    """
    wb = Workbook()
    ws = wb.active
    ws.title = "Отменённые бронирования"

    headers = [
        ('reservation_id', 'ID бронирования'),
        ('full_name', 'ФИО'),
        ('email', 'Электронная почта'),
        ('phone_number', 'Телефон'),
        ('participants_count', 'Количество участников'),
        ('booked_at', 'Дата бронирования'),
        ('session_datetime', 'Время сессии'),
        ('excursion_title', 'Название экскурсии'),
        ('place', 'Место экскурсии'),
        ('total_cost', 'Общая стоимость'),
        ('is_paid', 'Оплачена'),
        ('is_cancelled', 'Отменена'),
    ]
    ws.append([h[1] for h in headers])

    for r in reservations:
        ws.append([
            str(r.get('reservation_id', '')),
            str(r.get('full_name', '')),
            str(r.get('email', '')),
            str(r.get('phone_number', '')),
            str(r.get('participants_count', '')),
            format_datetime(r.get('booked_at', '')),
            format_datetime(r.get('session_datetime', '')),
            str(r.get('excursion_title', '')),
            str(r.get('place', '')),
            str(r.get('total_cost', '')),
            'Да' if r.get('is_paid') else 'Нет',
            'Да' if r.get('is_cancelled') else 'Нет',
        ])

    for col_idx, column_cells in enumerate(ws.columns, 1):
        max_length = max((len(str(cell.value)) if cell.value else 0) for cell in column_cells)
        ws.column_dimensions[get_column_letter(col_idx)].width = max_length + 2

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    return output.read()


def create_ical_from_reservation(reservation) -> bytes:
    """
    Создает iCal-файл для бронирования экскурсии.

    :param reservation: объект Reservation с привязанной сессией и мероприятием
    :return: байты iCal-файла
    """
    c = Calendar()
    e = Event()

    e.name = f"Событие: {reservation.session.event.title}"
    e.begin = reservation.session.start_datetime
    duration_minutes = getattr(reservation.session.event, 'duration', 60)
    e.duration = timedelta(minutes=duration_minutes)

    e.location = reservation.session.event.place or ""
    e.description = f"Бронирование экскурсии. Участников: {reservation.participants_count}"

    c.events.add(e)
    return c.serialize().encode('utf-8')


def save_file(file, subfolder: str = "") -> str:
    """
    Сохраняет загруженный файл в указанную папку проекта и возвращает относительный путь.

    :param file: объект загруженного файла (FileStorage)
    :param subfolder: подкаталог внутри папки загрузок
    :return: относительный путь к сохранённому файлу (например, 'media/uploads/requisites/filename.pdf')
    """
    return _save_upload(file, subfolder, file.content_type)
