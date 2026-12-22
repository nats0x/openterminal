"""Clock, live positions and position history for the public viewer.

Only positions sent to the local datagram socket reach the viewers.
"""
import asyncio
import json
import math
import os
import re
import socket
import time
from http import HTTPStatus
from urllib.parse import parse_qs, urlsplit

from history import History
from websockets.asyncio.server import serve

FEED = os.environ.get("TWIN_SOCKET", "/run/porttwin/feed.sock")
DATABASE = os.environ.get("TWIN_HISTORY", "/var/lib/porttwin/history.db")
ORIGINS = os.environ.get("TWIN_ORIGINS", "https://openterminal.eu").split(",")
MAX_UNITS = 100
positions = {}


def accept(data, now):
    """Return a clean position, or None when the datagram is not valid."""
    try:
        p = json.loads(data)
        ident, x, z, ts = p["id"], p["x"], p["z"], p["ts"]
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,24}", ident):
            return None
        if any(type(v) not in (int, float) or not math.isfinite(v) for v in (x, z, ts)):
            return None
        if max(abs(x), abs(z)) > 5000 or abs(ts - now) >= 10:
            return None
    except (ValueError, TypeError, KeyError, OverflowError, RecursionError):
        return None
    return {"id": ident, "x": x, "z": z, "ts": ts}


class Receiver(asyncio.DatagramProtocol):
    def datagram_received(self, data, addr):
        p = accept(data, time.time()) if len(data) <= 1024 else None
        if not p:
            return
        known = positions.get(p["id"])
        if (known and p["ts"] <= known["ts"]) or (not known and len(positions) >= MAX_UNITS):
            return
        positions[p["id"]] = p


async def stream(ws):
    while True:
        message = {"time": time.time(), "positions": list(positions.values()), "simulated": True}
        await ws.send(json.dumps(message))
        await asyncio.sleep(0.25)


def router(history):
    def route(connection, request):
        url = urlsplit(request.path)
        if url.path == "/live":
            return None
        if url.path != "/history":
            return connection.respond(HTTPStatus.NOT_FOUND, "")
        try:
            query = parse_qs(url.query)
            tracks, step = history.tracks(float(query["from"][0]), float(query["to"][0]))
        except (KeyError, ValueError):
            return connection.respond(HTTPStatus.BAD_REQUEST, "")
        response = connection.respond(HTTPStatus.OK, json.dumps({"tracks": tracks, "step": step}))
        del response.headers["Content-Type"]
        response.headers["Content-Type"] = "application/json"
        return response

    return route


async def keep(history):
    while True:
        now = time.time()
        for ident in [k for k, p in positions.items() if now - p["ts"] > 30]:
            del positions[ident]
        history.record(positions.values())
        if int(now) % 3600 < 5:
            history.prune(now)
        await asyncio.sleep(5)


async def main():
    os.umask(0o077)
    if os.path.exists(FEED):
        os.unlink(FEED)
    history = History(DATABASE)
    loop = asyncio.get_running_loop()
    await loop.create_datagram_endpoint(Receiver, local_addr=FEED, family=socket.AF_UNIX)
    async with serve(
        stream,
        "127.0.0.1",
        int(os.environ.get("TWIN_PORT", "8787")),
        max_size=1024,
        compression=None,
        origins=[*ORIGINS, None],
        process_request=router(history),
    ):
        await keep(history)


if __name__ == "__main__":
    asyncio.run(main())
