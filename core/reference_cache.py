from threading import Lock
from time import monotonic
from typing import TypeVar, cast

T = TypeVar("T")

_CACHE_TTL_SECONDS = 60
_cache: dict[str, tuple[float, object]] = {}
_cache_lock = Lock()


def get_reference_cache(key: str) -> T | None:
    now = monotonic()
    with _cache_lock:
        cached = _cache.get(key)
        if cached is None:
            return None
        expires_at, value = cached
        if expires_at <= now:
            _cache.pop(key, None)
            return None
        return cast(T, value)


def set_reference_cache(key: str, value: object) -> None:
    with _cache_lock:
        _cache[key] = (monotonic() + _CACHE_TTL_SECONDS, value)


def invalidate_reference_cache(key: str) -> None:
    with _cache_lock:
        _cache.pop(key, None)