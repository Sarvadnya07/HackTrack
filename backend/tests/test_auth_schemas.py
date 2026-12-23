from app.schemas.user import LoginRequest, RegisterRequest


def test_valid_registration_password_is_secret_wrapped():
    body = RegisterRequest(name="Test User", email="test@example.com", password="long-safe-password")
    assert body.password.get_secret_value() == "long-safe-password"
    assert "long-safe-password" not in repr(body)


def test_password_length_validation_is_deferred_to_value_free_auth_response():
    # Password fields parse as SecretStr so repr/serialization does not expose plaintext.
    registration = RegisterRequest(name="Test User", email="test@example.com", password="short")
    login = LoginRequest(email="test@example.com", password="é" * 37)
    assert "short" not in repr(registration)
    assert "é" * 37 not in repr(login)
