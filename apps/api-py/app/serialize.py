"""Turns database rows into JSON-ready dicts with the same keys and date format the website already uses."""

from datetime import datetime
from typing import Any

from sqlalchemy import inspect


def iso(dt: datetime | None) -> str | None:
    """UTC datetime -> "2022-09-30T00:00:00.000Z" (millisecond precision, like JavaScript's toISOString)."""
    if dt is None:
        return None
    return dt.strftime("%Y-%m-%dT%H:%M:%S.") + f"{dt.microsecond // 1000:03d}Z"


def row(obj: Any, exclude: tuple[str, ...] = ()) -> dict[str, Any]:
    """All columns of an ORM object, keyed by their database (camelCase) names."""
    out: dict[str, Any] = {}
    for attr in inspect(obj).mapper.column_attrs:
        key = attr.columns[0].name
        if key in exclude:
            continue
        value = getattr(obj, attr.key)
        out[key] = iso(value) if isinstance(value, datetime) else value
    return out
