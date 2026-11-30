FROM python:3.10-slim

WORKDIR /app
RUN pip install --no-cache-dir Flask==3.1.2 gunicorn==23.0.0 requests==2.32.5
COPY app.py ./
COPY templates ./templates
USER 65534:65534
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "--threads", "4", "app:app"]
