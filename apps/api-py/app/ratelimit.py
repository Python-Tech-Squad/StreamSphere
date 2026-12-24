"""Request rate limits: 100 per minute per client in general, 10 per minute on sign-in routes."""

from slowapi import Limiter
from slowapi.util import get_remote_address
from starlette.requests import Request


def client_ip(request: Request) -> str:
    """Render sits behind Cloudflare, which sets CF-Connecting-IP to the real visitor's address and overwrites any
    value the visitor sends. X-Forwarded-For cannot be used: Render keeps whatever the visitor put in it, so a fake
    address would get a fresh limit on every request. Locally there is no proxy and the socket address is used."""
    return request.headers.get("cf-connecting-ip") or get_remote_address(request)


limiter = Limiter(key_func=client_ip, default_limits=["100/minute"])
AUTH_LIMIT = "10/minute"
