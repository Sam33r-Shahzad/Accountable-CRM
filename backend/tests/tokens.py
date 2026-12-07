"""Tokens like Supabase's, signed with a key made for the test run, so the tests never reach Supabase."""

from datetime import UTC, datetime, timedelta

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

from backend import auth
from backend.auth import User

# One key for the whole run, as making one takes a moment.
KEY = ec.generate_private_key(ec.SECP256R1())


auth.signing_key = lambda _token: KEY.public_key()

PAT = User(id="0b9a1c4e-pat", name="Pat Tester", email="pat@example.test")
LEE = User(id="5d2f7e81-lee", name="", email="lee@example.test")


def token(user: User = PAT, key=KEY, **claims) -> str:
    """A token for this user. Claims given here replace the usual ones."""
    usual = {
        "sub": user.id,
        "email": user.email,
        "user_metadata": {"full_name": user.name} if user.name else {},
        "aud": "authenticated",
        "iss": "https://supabase.invalid/auth/v1",
        "exp": datetime.now(UTC) + timedelta(hours=1),
    }
    return jwt.encode(usual | claims, key, algorithm="ES256")
