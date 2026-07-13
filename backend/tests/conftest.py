import pytest

from app.db import reset_database


@pytest.fixture(scope="session", autouse=True)
def _init_database():
    # TestClient(app) without a `with` block doesn't run the lifespan startup
    # event, so the users/documents tables would never get created otherwise.
    reset_database()
