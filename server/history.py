"""SQLite log of external equipment positions, kept for a week."""
import math
import sqlite3

STEP = 5
KEEP = 7 * 24 * 3600
MAX_WINDOW = 24 * 3600
MAX_POINTS = 60_000


class History:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.executescript(
            """
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            CREATE TABLE IF NOT EXISTS position (
              id TEXT NOT NULL, t REAL NOT NULL, x REAL NOT NULL, z REAL NOT NULL,
              PRIMARY KEY (id, t)
            ) WITHOUT ROWID;
            CREATE INDEX IF NOT EXISTS position_t ON position (t);
            """
        )
        self.last = {}

    def record(self, positions):
        rows = [
            (p["id"], p["ts"], p["x"], p["z"])
            for p in positions
            if p["ts"] - self.last.get(p["id"], 0) >= STEP
        ]
        if not rows:
            return
        with self.db:
            self.db.executemany("INSERT OR IGNORE INTO position VALUES (?, ?, ?, ?)", rows)
        self.last.update((id_, t) for id_, t, _, _ in rows)

    def prune(self, now):
        with self.db:
            self.db.execute("DELETE FROM position WHERE t < ?", (now - KEEP,))
        self.last = {k: t for k, t in self.last.items() if now - t < KEEP}

    def tracks(self, start, end):
        if not 0 < end - start <= MAX_WINDOW:
            raise ValueError("La franja va de 0 a 24 horas")
        found = {}
        total = self.db.execute(
            "SELECT count(*) FROM position WHERE t BETWEEN ? AND ?", (start, end)
        ).fetchone()[0]
        # A long window with a lot of equipment keeps fewer positions of each one,
        # so that it always reaches the end.
        step = STEP * max(1, math.ceil(total / MAX_POINTS))
        query = (
            "SELECT id, min(t), x, z FROM position WHERE t BETWEEN ? AND ?"
            " GROUP BY id, CAST(t / ? AS INTEGER) ORDER BY 2"
        )
        for id_, t, x, z in self.db.execute(query, (start, end, step)):
            found.setdefault(id_, []).append([round(t, 1), round(x, 2), round(z, 2)])
        return found, step
