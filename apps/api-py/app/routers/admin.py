"""Admin routes: start a catalog sync, see sync history and catalog stats (ADMIN role required)."""

import asyncio

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..db import get_session
from ..models import Provider, SyncLog, Title, User
from ..security import admin_user
from ..serialize import row
from ..sync.service import sync_service

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_user)])
_running: set[asyncio.Task] = set()


@router.post("/sync", status_code=202)
async def start_sync():
    if sync_service.is_running:
        return {"started": False, "message": "Sync already running"}
    task = asyncio.create_task(sync_service.run_safely())  # runs in the background; results go to the sync logs
    _running.add(task)
    task.add_done_callback(_running.discard)
    return {"started": True}


@router.get("/sync-logs")
async def logs(db: AsyncSession = Depends(get_session)):
    return [row(log) for log in await db.scalars(select(SyncLog).order_by(SyncLog.started_at.desc()).limit(20))]


@router.get("/stats")
async def stats(db: AsyncSession = Depends(get_session)):
    async def count(model) -> int:
        return await db.scalar(select(func.count()).select_from(model)) or 0

    return {
        "titles": await count(Title),
        "providers": await count(Provider),
        "users": await count(User),
        "syncRunning": sync_service.is_running,
    }
