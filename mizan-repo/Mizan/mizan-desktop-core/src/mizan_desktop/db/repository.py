"""Repository and UnitOfWork stubs
"""
class Repository:
    def __init__(self, engine=None):
        self.engine = engine

    def get(self, id_):
        return None

class UnitOfWork:
    def __init__(self, repo: Repository):
        self.repo = repo

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        pass
