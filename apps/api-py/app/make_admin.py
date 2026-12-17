"""Gives a user the ADMIN role.  Usage:  python -m app.make_admin user@example.com"""

import asyncio
import sys

from sqlalchemy import update

from .db import get_engine, session_factory
from .models import User


async def main(email: str) -> None:
    async with session_factory()() as db:
        result = await db.execute(update(User).where(User.email == email.lower()).values(role="ADMIN"))
        await db.commit()
    await get_engine().dispose()
    print(f"{email.lower()} is now ADMIN" if result.rowcount else f"No user with email {email}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Pass an email")
    asyncio.run(main(sys.argv[1]))
