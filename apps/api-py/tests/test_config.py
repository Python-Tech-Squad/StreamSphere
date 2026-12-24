from app.config import Settings

SECRET = "x" * 32


def test_plain_url_gets_the_asyncpg_driver_and_no_ssl():
    s = Settings(database_url="postgresql://stream:stream@localhost:5432/streamsphere?schema=public", jwt_secret=SECRET)
    assert s.async_database_url == "postgresql+asyncpg://stream:stream@localhost:5432/streamsphere"
    assert s.db_connect_args == {}


def test_hosted_url_with_sslmode_require_turns_ssl_on():
    s = Settings(
        database_url="postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/streamsphere?sslmode=require&channel_binding=require",
        jwt_secret=SECRET,
    )
    assert s.async_database_url == "postgresql+asyncpg://u:p@ep-x.ap-southeast-1.aws.neon.tech/streamsphere"
    assert s.db_connect_args == {"ssl": "require"}
