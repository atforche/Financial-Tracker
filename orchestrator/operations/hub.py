"""The hub's identity service as the local stacks and checks run it: development sign-in on localhost."""

from __future__ import annotations

import base64
import hashlib
import json
import secrets
from http.client import HTTPResponse
from http.cookiejar import CookieJar
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit
from urllib.request import (
    HTTPCookieProcessor,
    HTTPRedirectHandler,
    OpenerDirector,
    Request,
    build_opener,
)

#: Client secret shared by a local identity service and the apps that sign in through it. Local only.
DEVELOPMENT_CLIENT_SECRET = "local-development-secret"

#: The development users the identity service creates: an administrator, a standard user, and a read-only user.
DEVELOPMENT_ADMINISTRATOR = "local-developer"
DEVELOPMENT_STANDARD_USER = "local-standard"


def launcher_settings(
    *, hub_url: str, launcher_url: str, auth_secret: str
) -> dict[str, str]:
    """The launcher's settings for signing in through a local identity service, whose API it calls."""

    return {
        "HUB_ISSUER": hub_url,
        "HUB_CLIENT_SECRET": DEVELOPMENT_CLIENT_SECRET,
        "PUBLIC_ORIGIN": launcher_url.rstrip("/"),
        "API_URL": hub_url.rstrip("/"),
        "AUTH_SECRET": auth_secret,
    }


def development_settings(
    *,
    port: int,
    finance_url: str,
    database_path: str,
    keys_directory: str,
    log_directory: str,
    launcher_url: str = "http://localhost:3002/",
) -> dict[str, str]:
    """The identity service's settings for development sign-in on ``localhost:port``."""

    return {
        "ASPNETCORE_ENVIRONMENT": "Development",
        "ASPNETCORE_HTTP_PORTS": str(port),
        "AUTH_MODE": "development",
        "HUB_ISSUER": f"http://localhost:{port}/",
        "DATABASE_PATH": database_path,
        "KEYS_DIRECTORY": keys_directory,
        "LOG_DIRECTORY": log_directory,
        "Apps__finance__Url": finance_url,
        "Apps__finance__ClientSecret": DEVELOPMENT_CLIENT_SECRET,
        "Launcher__Url": launcher_url,
        "Launcher__ClientSecret": DEVELOPMENT_CLIENT_SECRET,
    }


class _DoNotFollowRedirects(HTTPRedirectHandler):
    def redirect_request(self, *_args: object, **_kwargs: object) -> None:
        return None


def _open(opener: OpenerDirector, request: Request | str) -> tuple[int, str]:
    """Sends a request without following its redirect, and returns the status and location."""
    try:
        response: HTTPResponse = opener.open(request, timeout=30)
        return response.status, response.headers.get("Location", "")
    except HTTPError as error:
        return error.code, error.headers.get("Location", "")


def development_access_token(
    hub_url: str,
    subject: str,
    app_url: str,
    client_secret: str = DEVELOPMENT_CLIENT_SECRET,
) -> str:
    """Signs a development user in to finance through the hub's code flow, and returns the access token."""

    callback = urljoin(app_url, "api/auth/callback/hub")
    verifier = secrets.token_urlsafe(48)
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
        .rstrip(b"=")
        .decode()
    )
    # The hub keeps its sign-in in a session cookie, which carries the request on to the app.
    opener = build_opener(HTTPCookieProcessor(CookieJar()), _DoNotFollowRedirects())
    authorize = (
        urljoin(hub_url, "connect/authorize")
        + "?"
        + urlencode(
            {
                "client_id": "finance",
                "response_type": "code",
                "redirect_uri": callback,
                "scope": "openid finance",
                "code_challenge": challenge,
                "code_challenge_method": "S256",
            }
        )
    )
    _, location = _open(opener, authorize)
    return_url = parse_qs(urlsplit(urljoin(hub_url, location)).query)["ReturnUrl"][0]
    sign_in = Request(
        urljoin(hub_url, "development/sign-in"),
        data=urlencode({"subject": subject, "returnUrl": return_url}).encode(),
        method="POST",
    )
    status, location = _open(opener, sign_in)
    _, location = _open(opener, urljoin(hub_url, location))
    code = parse_qs(urlsplit(location).query).get("code")
    if not code:
        raise RuntimeError(f"The hub did not sign in {subject} (status {status}).")
    token_request = Request(
        urljoin(hub_url, "connect/token"),
        data=urlencode(
            {
                "grant_type": "authorization_code",
                "code": code[0],
                "redirect_uri": callback,
                "code_verifier": verifier,
                "client_id": "finance",
                "client_secret": client_secret,
            }
        ).encode(),
        method="POST",
    )
    with build_opener().open(token_request, timeout=30) as response:
        return str(json.load(response)["access_token"])
