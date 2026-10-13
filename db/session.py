from sqlalchemy.orm import sessionmaker

from core.config import engine

SessionLocal = sessionmaker(
    bind = engine, 

    autoflush = False,
    autocommit = False,
)