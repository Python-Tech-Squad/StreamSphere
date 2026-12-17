"""One-off catalog sync.  Usage:  python -m app.sync.cli [pages]"""

import asyncio
import logging
import sys

from ..db import get_engine
from .service import sync_service


async def main() -> None:
    pages = int(sys.argv[1]) if len(sys.argv) > 1 else None
    try:
        print(await sync_service.run(pages))
    finally:
        await get_engine().dispose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    asyncio.run(main())
