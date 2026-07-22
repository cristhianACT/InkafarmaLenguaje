import os
import secrets
from datetime import timedelta
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# Carga las variables definidas en el archivo .env (si existe) hacia el entorno.
# Sin esta línea, aunque tengas un .env con DATABASE_URL, Flask lo ignoraría
# y seguiría usando SQLite por defecto.
load_dotenv(os.path.join(BASE_DIR, ".env"))


class Config:
    # Si no hay SECRET_KEY en el entorno/.env, se genera una aleatoria en
    # cada arranque (en vez de caer en un valor fijo y predecible). Esto
    # invalida las sesiones activas al reiniciar el servidor, pero es
    # preferible a tener una clave adivinable si alguien olvida configurar
    # el .env. Para producción, define SECRET_KEY explícitamente en .env.
    SECRET_KEY = os.environ.get("SECRET_KEY") or secrets.token_hex(32)

    # Si existe un .env con DATABASE_URL (como el que trae este proyecto,
    # configurado para PostgreSQL/pgAdmin), se usa esa base de datos.
    # Si no existe .env o no tiene DATABASE_URL, cae automáticamente a
    # SQLite (cero configuración), ideal para pruebas rápidas.
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", f"sqlite:///{os.path.join(BASE_DIR, 'inkafarma.db')}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    PERMANENT_SESSION_LIFETIME = timedelta(hours=8)

    # Endurecimiento de la cookie de sesión contra CSRF/robo de cookie:
    # - SAMESITE "Lax": el navegador no manda la cookie en peticiones
    #   cross-site que modifican estado (POST/PUT/DELETE de otro sitio),
    #   pero sí la manda en navegación normal (seguir un link), así que no
    #   rompe nada del uso normal del sistema.
    # - SECURE: exige HTTPS para mandar la cookie. Por defecto queda
    #   apagado porque en desarrollo local se sirve por HTTP; en
    #   producción (detrás de HTTPS) debe activarse con la variable de
    #   entorno SESSION_COOKIE_SECURE=true.
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "false").lower() == "true"
    SESSION_COOKIE_HTTPONLY = True

    # Protección CSRF (Flask-WTF, ver extensions.py). Los tokens no
    # expiran mientras dure la sesión: el flujo de este sistema no tiene
    # formularios abiertos por horas, así que no hace falta acortarlos.
    WTF_CSRF_TIME_LIMIT = None

    # Umbral de días para considerar un lote "próximo a vencer" (usado por el módulo lógico)
    DIAS_ALERTA_VENCIMIENTO = 30

    # Correo saliente (recuperación de contraseña). Se usa una cuenta de Gmail
    # con "contraseña de aplicación" (no la contraseña normal de la cuenta).
    MAIL_SERVER = os.environ.get("MAIL_SERVER", "smtp.gmail.com")
    MAIL_PORT = int(os.environ.get("MAIL_PORT", 587))
    MAIL_USERNAME = os.environ.get("MAIL_USERNAME")
    MAIL_PASSWORD = os.environ.get("MAIL_PASSWORD")
    MAIL_DEFAULT_SENDER = os.environ.get("MAIL_DEFAULT_SENDER", MAIL_USERNAME)


class ConfigPruebas(Config):
    """Configuración usada por la suite de tests (ver tests/conftest.py):
    base de datos SQLite en memoria, aislada por completo de la base de
    datos real de desarrollo."""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    # La suite de tests llama a las rutas directamente con el test client
    # (sin cargar el HTML ni el token embebido); probar CSRF en sí mismo
    # no es el objetivo de esos tests, así que se desactiva solo aquí.
    WTF_CSRF_ENABLED = False
