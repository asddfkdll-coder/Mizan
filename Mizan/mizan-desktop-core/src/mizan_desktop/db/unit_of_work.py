"""UnitOfWork pattern placeholder
"""
class UnitOfWork:
    def __init__(self, session_factory=None):
        self.session_factory = session_factory

    def begin(self):
        pass

    def commit(self):
        pass

    def rollback(self):
        pass
