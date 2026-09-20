import os

# Must be set before importing any app module (engine binds to this URL at import).
os.environ["DATABASE_URL"] = "postgresql+asyncpg://civic:civic_dev_pass@localhost:5432/civicdb_test"
os.environ["DEMO_MODE"] = "true"
os.environ["DEBUG"] = "false"
os.environ["UPLOAD_DIR"] = r"C:\Users\DELL\AppData\Local\Temp\opencode\civicos_test_uploads"

import pytest_asyncio  # noqa: E402

import app.db.models  # noqa: F401  (register all tables on Base.metadata)
from app.db.base import Base  # noqa: E402
from app.db.models.municipality import Municipality  # noqa: E402
from app.db.models.team import Team, TeamMember  # noqa: E402
from app.db.models.user import User  # noqa: E402
from app.db.session import async_session_factory, engine  # noqa: E402


@pytest_asyncio.fixture(scope="session", autouse=True)
async def reset_database():
    """Recreate the schema once per test session."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session():
    """A bare session for direct model manipulation in tests."""
    async with async_session_factory() as session:
        yield session


@pytest_asyncio.fixture(params=["citizen", "team", "admin"])
async def user_role(request):
    return request.param


@pytest_asyncio.fixture
async def client():
    import httpx

    from app.main import app

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c