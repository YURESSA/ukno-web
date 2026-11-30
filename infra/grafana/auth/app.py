import os
import secrets
import sqlite3
import time
from contextlib import closing

import requests
from flask import Flask, make_response, redirect, render_template, request


app = Flask(__name__)
UKNO_URL = os.environ['UKNO_URL'].rstrip('/')
COOKIE_SECURE = os.environ.get('COOKIE_SECURE') == 'true'
SESSION_COOKIE = 'ukno_grafana_session'
CSRF_COOKIE = 'ukno_grafana_csrf'
SESSION_LIFETIME = 8 * 60 * 60
DASHBOARD_URL = '/d/ukno-analytics'
SESSION_DB = '/tmp/ukno-grafana-sessions.sqlite3'

os.umask(0o077)
with closing(sqlite3.connect(SESSION_DB)) as connection, connection:
    connection.execute('''
        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY, access_token TEXT NOT NULL, expires_at INTEGER NOT NULL
        )
    ''')

def set_cookie(response, name, value, lifetime):
    response.set_cookie(name, value, max_age=lifetime, secure=COOKIE_SECURE,
                        httponly=True, samesite='Strict')


def render_login(error=None, status=200):
    csrf = secrets.token_urlsafe(32)
    response = make_response(render_template('login.html', error=error, csrf=csrf), status)
    set_cookie(response, CSRF_COOKIE, csrf, 10 * 60)
    return response


def admin_profile():
    session_id = request.cookies.get(SESSION_COOKIE)
    if not session_id:
        return None
    with closing(sqlite3.connect(SESSION_DB)) as connection:
        session = connection.execute(
            'SELECT access_token FROM sessions WHERE id = ? AND expires_at > ?',
            (session_id, int(time.time())),
        ).fetchone()
    if not session:
        return None

    response = requests.get(f'{UKNO_URL}/api/admin/profile',
                            headers={'Authorization': f'Bearer {session[0]}'},
                            timeout=4, allow_redirects=False)
    if response.status_code in (401, 403, 404, 422):
        return None
    if response.status_code != 200:
        raise requests.RequestException('UKNO profile request failed')
    profile = response.json()
    if profile.get('role') == 'admin' and type(profile.get('user_id')) is int:
        return profile
    return None


@app.after_request
def private_response(response):
    response.headers['Cache-Control'] = 'no-store'
    response.headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"
    return response


@app.route('/login', methods=['GET', 'POST'])
def login():
    try:
        if request.method == 'GET':
            return redirect(DASHBOARD_URL, code=303) if admin_profile() else render_login()

        csrf = request.form.get('csrf', '')
        cookie_csrf = request.cookies.get(CSRF_COOKIE, '')
        if not cookie_csrf or not secrets.compare_digest(csrf.encode(), cookie_csrf.encode()):
            return render_login('Открой форму заново и повтори вход.', 400)

        credentials = {'email': request.form.get('email', '').strip(),
                       'password': request.form.get('password', '')}
        response = requests.post(f'{UKNO_URL}/api/admin/login', json=credentials,
                                 timeout=4, allow_redirects=False)
        if response.status_code in (400, 401, 403, 422):
            return render_login('Проверь email и пароль администратора UKNO.', 401)
        if response.status_code != 200:
            return render_login('Вход через UKNO временно недоступен.', 503)
        result = response.json()
    except requests.RequestException:
        return render_login('Вход через UKNO временно недоступен.', 503)

    if result.get('role') != 'admin' or not isinstance(result.get('access_token'), str):
        return render_login('Вход через UKNO временно недоступен.', 503)

    session_id = secrets.token_urlsafe(32)
    now = int(time.time())
    with closing(sqlite3.connect(SESSION_DB)) as connection, connection:
        connection.execute('DELETE FROM sessions WHERE expires_at <= ? OR id = ?',
                           (now, request.cookies.get(SESSION_COOKIE)))
        connection.execute('INSERT INTO sessions VALUES (?, ?, ?)',
                           (session_id, result['access_token'], now + SESSION_LIFETIME))
    redirect_response = redirect(DASHBOARD_URL, code=303)
    set_cookie(redirect_response, SESSION_COOKIE, session_id, SESSION_LIFETIME)
    set_cookie(redirect_response, CSRF_COOKIE, '', 0)
    return redirect_response


@app.get('/session/check')
def check_session():
    try:
        profile = admin_profile()
    except requests.RequestException:
        return '', 503
    if not profile:
        return '', 401
    return '', 204, {'X-UKNO-User': f'ukno-{profile["user_id"]}'}


@app.get('/logout')
def logout():
    with closing(sqlite3.connect(SESSION_DB)) as connection, connection:
        connection.execute('DELETE FROM sessions WHERE id = ?', (request.cookies.get(SESSION_COOKIE),))
    response = redirect('/login', code=303)
    set_cookie(response, SESSION_COOKIE, '', 0)
    return response
