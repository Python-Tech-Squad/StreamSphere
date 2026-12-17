"""Request rate limits: 100 per minute per client in general, 10 per minute on sign-in routes."""

from slowapi import Limiter
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])
AUTH_LIMIT = "10/minute"
