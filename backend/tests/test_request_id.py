import uuid

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.middleware.request_id import RequestIdMiddleware, validated_request_id


def test_request_id_accepts_only_canonical_uuid_and_replaces_bad_values():
    valid = str(uuid.uuid4())
    assert validated_request_id(valid) == valid
    assert validated_request_id(valid.upper()) == valid
    for bad in (None, "", "not-a-uuid", "x" * 37, valid + "0", "../" + valid):
        generated = validated_request_id(bad)
        assert generated != bad
        uuid.UUID(generated)


def test_request_id_is_returned_and_attached_to_errors():
    app = FastAPI()
    app.add_middleware(RequestIdMiddleware)

    @app.get("/fail")
    async def fail():
        raise RuntimeError("secret internal detail should not be returned")

    client = TestClient(app, raise_server_exceptions=False)
    supplied = str(uuid.uuid4())
    response = client.get("/fail", headers={"X-Request-ID": supplied})
    assert response.status_code == 500
    assert response.headers["X-Request-ID"] == supplied
    assert response.json() == {"detail": "Internal server error"}

    bad = client.get("/missing", headers={"X-Request-ID": "bad-id"})
    assert bad.status_code == 404
    assert bad.headers["X-Request-ID"] != "bad-id"
    uuid.UUID(bad.headers["X-Request-ID"])
