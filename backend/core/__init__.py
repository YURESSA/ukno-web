import json
import logging
import os
import re
from time import time

import flask
from flask import Flask
from flask_cors import CORS
from werkzeug.exceptions import HTTPException, RequestEntityTooLarge

from .config import Config
from .database import db, migrate
from .extensions import jwt, api, mail


def create_app(testing=False):
    from backend.api.errors import ensure_error_message, error_response, http_error_response
    from backend.api.error_docs import document_error_responses
    from backend.core.errors import ApiError

    app = Flask(__name__, template_folder=Config.TEMPLATE_FOLDER, static_folder=Config.STATIC_FOLDER)
    app.config.from_object(Config)
    CORS(app, supports_credentials=True, resources={r"/*": {"origins": "*"}})
    app.config['MEDIA_FOLDER'] = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'media', 'uploads')
    # RESTX replaces handle_user_exception; retain Flask's dispatcher for API resources.
    app.extensions["flask_error_handler"] = app.handle_user_exception
    api.init_app(app)
    jwt.init_app(app)
    mail.init_app(app)
    db.init_app(app)
    migrate.init_app(app, db)

    with app.app_context():
        try:
            from sqlalchemy import text
            with db.engine.connect() as conn:
                for table, col, col_def in [
                    ("merch_products", "is_deleted", "BOOLEAN DEFAULT 0 NOT NULL"),
                    ("merch_banners", "button_text", "VARCHAR(100)"),
                    ("merch_banners", "image_text", "VARCHAR(255)"),
                    ("merch_orders", "delivery_method", "VARCHAR(50) DEFAULT 'pickup'"),
                    ("merch_orders", "pay_by_card", "BOOLEAN DEFAULT 1"),
                ]:
                    try:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {col_def}"))
                        conn.commit()
                    except Exception:
                        pass
        except Exception:
            pass

    register_apps(app)
    document_error_responses(api)
    app.after_request(ensure_error_message)
    if testing:
        app.config["TESTING"] = True
        app.config["JWT_SECRET_KEY"] = "test-secret"

    app.logger.setLevel(logging.INFO)
    log_api_error_reason = os.environ.get("UKNO_LOG_API_ERROR_REASON") == "true"
    if os.environ.get("WERKZEUG_RUN_MAIN") == "true":
        log_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logs', 'app.log')
        os.makedirs(os.path.dirname(log_file), exist_ok=True)

        file_handler = logging.FileHandler(log_file)
        file_handler.setLevel(logging.INFO)
        formatter = logging.Formatter('[%(asctime)s] [%(levelname)s] %(message)s')
        file_handler.setFormatter(formatter)

        if not any(isinstance(h, logging.FileHandler) for h in app.logger.handlers):
            app.logger.addHandler(file_handler)

        app.logger.info("Приложение Flask создано и расширения инициализированы")

    @app.before_request
    def start_timer():
        flask.g.start_time = time()

    @app.after_request
    def log_request_info(response):
        duration = round((time() - flask.g.start_time) * 1000, 2)

        if response.status_code >= 400:
            details = ""
            if log_api_error_reason and flask.request.path.startswith("/api/"):
                payload = response.get_json(silent=True)
                if isinstance(payload, dict):
                    message = next((payload[key].strip() for key in ("message", "msg", "error", "detail")
                                    if isinstance(payload.get(key), str) and payload[key].strip()), "")
                    if message:
                        reason = re.sub(r"https?://[^\s]+", "[URL]", message.splitlines()[0], flags=re.IGNORECASE)
                        details = " message=" + json.dumps(reason[:500], ensure_ascii=False)
            app.logger.error(
                f"{flask.request.remote_addr} {flask.request.method} {flask.request.path} "
                f"{response.status_code} {duration}ms "
                f"UA:{flask.request.headers.get('User-Agent')}{details}"
            )

        return response

    @app.errorhandler(RequestEntityTooLarge)
    def handle_request_entity_too_large(e):
        return {
            "message": "Uploaded form data is too large",
            "max_content_length": app.config.get("MAX_CONTENT_LENGTH"),
            "max_form_memory_size": app.config.get("MAX_FORM_MEMORY_SIZE"),
        }, 413

    app.register_error_handler(ApiError, error_response)
    app.register_error_handler(HTTPException, http_error_response)

    @app.errorhandler(Exception)
    def handle_exception(e):
        duration = round((time() - flask.g.start_time) * 1000, 2)

        app.logger.exception(
            f"UNHANDLED ERROR: {flask.request.remote_addr} {flask.request.method} {flask.request.path} "
            f"{duration}ms UA:{flask.request.headers.get('User-Agent')}"
        )

        return {"message": "Internal server error"}, 500

    return app


def register_apps(app):
    from backend.api.user import user_ns
    api.add_namespace(user_ns, path='/api/user')

    from backend.api.admin import admin_ns
    api.add_namespace(admin_ns, path='/api/admin')

    from backend.api.resident import resident_ns
    api.add_namespace(resident_ns, path='/api/resident')

    from backend.api.references import ref_ns
    api.add_namespace(ref_ns, path='/api/references')

    from backend.api.webhook import webhook_ns
    api.add_namespace(webhook_ns, path='/api/webhook')

    from backend.api.login import login_ns
    api.add_namespace(login_ns, path='/api')

    from backend.api.frontend_logs import frontend_logs_ns
    api.add_namespace(frontend_logs_ns, path='/api/frontend-logs')

    from backend.api.yandex import yandex_ns
    api.add_namespace(yandex_ns, path='/api/yandex')
