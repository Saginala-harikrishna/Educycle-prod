import os
import unittest
from datetime import UTC, datetime, timedelta
from types import SimpleNamespace
from uuid import uuid4

os.environ["JWT_SECRET_KEY"] = "local-security-regression-test-key-at-least-32-bytes"
os.environ["JWT_ALGORITHM"] = "HS256"
os.environ["DB_USER"] = "test"
os.environ["DB_PASSWORD"] = "test"
os.environ["DB_HOST"] = "localhost"
os.environ["DB_PORT"] = "5432"
os.environ["DB_NAME"] = "test"
os.environ["CLOUDINARY_CLOUD_NAME"] = "test"
os.environ["CLOUDINARY_API_KEY"] = "test"
os.environ["CLOUDINARY_API_SECRET"] = "test"

import jwt
from fastapi import HTTPException

from core.dependencies import ALGORITHM, SECRET_KEY, get_current_user
from routers.admin import update_user_status
from schemas.admin import UserStatusUpdate


class MissingTokenVersionTests(unittest.TestCase):
    def test_access_token_without_version_claim_is_rejected(self):
        now = datetime.now(UTC)
        token = jwt.encode(
            {
                "sub": str(uuid4()),
                "iat": now,
                "exp": now + timedelta(minutes=5),
                "type": "access",
            },
            SECRET_KEY,
            algorithm=ALGORITHM,
        )

        class UnusedDatabase:
            def execute(self, statement):
                raise AssertionError("invalid tokens must not query users")

        with self.assertRaises(HTTPException) as raised:
            get_current_user(
                credentials=None,
                cookie_token=token,
                db=UnusedDatabase(),
            )

        self.assertEqual(raised.exception.status_code, 401)


class AdminStatusRevocationTests(unittest.TestCase):
    def test_status_change_increments_token_version(self):
        user = SimpleNamespace(
            id=uuid4(),
            full_name="Test User",
            email="test@example.invalid",
            college_id=None,
            college=None,
            role="student",
            status="active",
            token_version=4,
        )

        class FakeDatabase:
            def scalar(self, statement):
                return user

            def commit(self):
                pass

            def scalars(self, statement):
                return SimpleNamespace(one=lambda: user)

        updated = update_user_status(
            user_id=user.id,
            data=UserStatusUpdate(status="suspended"),
            current_admin=SimpleNamespace(id=uuid4()),
            db=FakeDatabase(),
        )

        self.assertEqual(updated.status, "suspended")
        self.assertEqual(updated.token_version, 5)

    def test_unchanged_status_does_not_increment_token_version(self):
        user = SimpleNamespace(
            id=uuid4(),
            full_name="Test User",
            email="test@example.invalid",
            college_id=None,
            college=None,
            role="student",
            status="active",
            token_version=4,
        )

        class FakeDatabase:
            def scalar(self, statement):
                return user

            def commit(self):
                pass

            def scalars(self, statement):
                return SimpleNamespace(one=lambda: user)

        update_user_status(
            user_id=user.id,
            data=UserStatusUpdate(status="active"),
            current_admin=SimpleNamespace(id=uuid4()),
            db=FakeDatabase(),
        )

        self.assertEqual(user.token_version, 4)


if __name__ == "__main__":
    unittest.main()