"""Test settings. Unit tests need no database. Integration tests run only when TEST_DATABASE_URL is set,
and they empty that database, so never point it at your real one."""

import os

TEST_DB = os.environ.get("TEST_DATABASE_URL")
os.environ["DATABASE_URL"] = TEST_DB or "postgresql://unused:unused@localhost:1/unused"
os.environ["JWT_SECRET"] = "test-only-secret-0123456789abcdef0123456789"
os.environ["SCHEDULER_ENABLED"] = "false"
os.environ["FIREBASE_PROJECT_ID"] = ""
os.environ["TMDB_API_KEY"] = ""
os.environ["CATALOG_SOURCES"] = "tvmaze"
