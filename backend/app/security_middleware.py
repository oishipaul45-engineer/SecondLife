
import time
import threading

from collections import defaultdict, deque
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse


class RequestLimiter:

    def __init__(self):
        self.records = defaultdict(deque)
        self.lock = threading.Lock()
        self.last_cleanup = time.monotonic()
        self.max_buckets = 20000

    def check(self, client, group, limit, window=60):

        now = time.monotonic()
        key = (client, group)

        with self.lock:

            if now - self.last_cleanup > 60:

                expired = []

                for bucket, timestamps in self.records.items():

                    while timestamps and timestamps[0] <= now - 60:
                        timestamps.popleft()

                    if not timestamps:
                        expired.append(bucket)

                for bucket in expired:
                    del self.records[bucket]

                self.last_cleanup = now

            if (
                key not in self.records
                and len(self.records) >= self.max_buckets
            ):
                return False, 60

            timestamps = self.records[key]

            while timestamps and timestamps[0] <= now - window:
                timestamps.popleft()

            if len(timestamps) >= limit:

                retry_after = max(
                    1,
                    int(window - (now - timestamps[0])) + 1
                )

                return False, retry_after

            timestamps.append(now)

            return True, 0


limiter = RequestLimiter()


def request_group(path, method):

    path = path.rstrip("/")

    if method == "POST":

        if path == "/auth/login":
            return "login", 10

        if path == "/auth/signup":
            return "signup", 5

        if (
            path.startswith("/community/connections/")
            and path.endswith("/messages")
        ):
            return "messages", 30

        if path in (
            "/listings",
            "/listings/with-images"
        ):
            return "publish", 10

        if path == "/safety/reports":
            return "reports", 5

        if path == "/community/connections":
            return "connections", 15

        if path == "/together/organisations":
            return "organisation_apply", 5

        if path == "/together/campaigns":
            return "campaign_create", 10

        if (
            path.startswith("/together/campaigns/")
            and path.endswith("/contribute")
        ):
            return "contributions", 15

    return "general", 300


class SecurityMiddleware(BaseHTTPMiddleware):

    @staticmethod
    def secure_headers(response):

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"

        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=()"
        )

        return response

    async def dispatch(self, request, call_next):

        path = request.url.path
        method = request.method.upper()

        if method == "OPTIONS" or path == "/health":

            response = await call_next(request)

            return self.secure_headers(response)

        client = (
            request.client.host
            if request.client
            else "unknown"
        )

        group, limit = request_group(path, method)

        allowed, retry_after = limiter.check(
            client,
            "global",
            300
        )

        if allowed and group != "general":

            allowed, retry_after = limiter.check(
                client,
                group,
                limit
            )

        if not allowed:

            response = JSONResponse(
                status_code=429,
                content={
                    "detail": (
                        "Too many requests. "
                        "Please try again shortly."
                    ),
                    "retry_after": retry_after
                }
            )

            response.headers["Retry-After"] = str(
                retry_after
            )

            response.headers["Cache-Control"] = "no-store"

            return self.secure_headers(response)

        response = await call_next(request)

        if (
            request.headers.get("authorization")
            or path.startswith("/auth")
            or path.startswith("/admin")
            or path.startswith("/notifications")
            or path.startswith("/community")
            or path.startswith("/impact")
            or path.startswith("/safety")
        ):

            response.headers["Cache-Control"] = "no-store"

        return self.secure_headers(response)
