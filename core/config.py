
import os
import urllib.parse

from dotenv import load_dotenv
from sqlalchemy import create_engine

load_dotenv()

user = os.getenv("DB_USER")
password = os.getenv("DB_PASSWORD")
host = os.getenv("DB_HOST", "localhost")
port = os.getenv("DB_PORT", "5432")
db_name = os.getenv("DB_NAME")

if not all([user, password, host, port, db_name]):
    raise ValueError("Missing database settings in .env")

password_encoded = urllib.parse.quote_plus(password)

DATABASE_URL = (
    f"postgresql+psycopg2://{user}:{password_encoded}"
    f"@{host}:{port}/{db_name}"
)

engine = create_engine(
    DATABASE_URL,
    pool_size=5,
    max_overflow=10,
    pool_timeout=30,
    pool_recycle=1800,
    pool_pre_ping=True,
)

