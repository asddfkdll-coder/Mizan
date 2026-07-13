"""Database models and repository stubs
"""
from dataclasses import dataclass

@dataclass
class User:
    id: int
    username: str
    email: str

class Repository:
    def get_user(self, user_id: int) -> User | None:
        return None
