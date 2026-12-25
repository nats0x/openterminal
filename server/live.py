"""Clock and live positions for the public viewer.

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
from urllib.parse import urlsplit

from websockets.asyncio.server import broadcast, serve

FEED = os.environ.get("TWIN_SOCKET", "/run/porttwin/feed.sock")
ORIGINS = os.environ.get("TWIN_ORIGINS", "https://openterminal.eu").split(",")
MAX_UNITS = 100
# Kinds of equipment, as TIC 4.0 names them, with the shuttle carriers and the AGV
TYPES = {"STS", "RTG", "RMG", "ASC", "SC", "RS", "TH", "ECH", "TT", "SHC", "AGV"}
positions = {}
viewers = set()


def number(v, low, high):
    """Whether v is a number between two others, which NaN and infinity never are."""
    return type(v) in (int, float) and low <= v <= high


def details(p):
    """What a position may say besides where it is. Anything that is not understood is left out."""
    kind, angle, load = p.get("type"), p.get("angle"), p.get("load")
    found = {}
    if isinstance(kind, str) and kind in TYPES:
        found["type"] = kind
    if number(angle, -360, 360):
        found["angle"] = angle % 360
    if number(p.get("speed"), 0, 60):
        found["speed"] = p["speed"]
    if type(p.get("quality")) is int and 0 <= p["quality"] <= 6:
        found["quality"] = p["quality"]
    if isinstance(load, str) and re.fullmatch(r"[A-Z0-9]{1,15}", load):
        found["load"] = load
    return found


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
    return {"id": ident, "x": x, "z": z, "ts": ts, **details(p)}


class Receiver(asyncio.DatagramProtocol):
    # Keeps the last position of each equipment. One that is no newer than what is known is dropped,
    # and so is a new equipment when there are already MAX_UNITS.
    def datagram_received(self, data, addr):
        p = accept(data, time.time()) if len(data) <= 1024 else None
        if not p:
            return
        known = positions.get(p["id"])
        if (known and p["ts"] <= known["ts"]) or (not known and len(positions) >= MAX_UNITS):
            return
        positions[p["id"]] = p


def message():
    """The hour and every position, as the viewers read them."""
    return json.dumps(
        {"time": time.time(), "positions": list(positions.values()), "simulated": True}
    )


async def stream(ws):
    """Send the hour and the positions to a new viewer and list it until it leaves."""
    broadcast([ws], message())
    viewers.add(ws)
    try:
        await ws.wait_closed()
    finally:
        viewers.discard(ws)


async def share():
    """Send the same text to all: four times a second, or every five without equipment.

    A viewer connects again after 15 seconds without news.
    """
    turn = 0
    while True:
        await asyncio.sleep(0.25)
        turn += 1
        if positions or turn % 20 == 0:
            broadcast(viewers, message())


# Only /live is served. With None, websockets goes on and opens the connection.
def route(connection, request):
    if urlsplit(request.path).path != "/live":
        return connection.respond(HTTPStatus.NOT_FOUND, "")


async def clean():
    """Forget the equipment whose last position is over 30 seconds old."""
    while True:
        now = time.time()
        for ident in [k for k, p in positions.items() if now - p["ts"] > 30]:
            del positions[ident]
        await asyncio.sleep(5)


# The mask leaves the socket to the user of the service. The file of an earlier run goes first:
# asyncio takes away an old socket on its own, but no other file.
async def main():
    os.umask(0o077)
    if os.path.exists(FEED):
        os.unlink(FEED)
    loop = asyncio.get_running_loop()
    await loop.create_datagram_endpoint(Receiver, local_addr=FEED, family=socket.AF_UNIX)
    async with serve(
        stream,
        "127.0.0.1",
        int(os.environ.get("TWIN_PORT", "8787")),
        max_size=1024,
        compression=None,
        origins=[*ORIGINS, None],
        process_request=route,
    ):
        await asyncio.gather(share(), clean())


if __name__ == "__main__":
    asyncio.run(main())
