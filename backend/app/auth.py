"""Verify the Supabase access token the app sends as `Authorization: Bearer`.

Supabase projects sign user JWTs one of two ways:
  * New (default): asymmetric JWT Signing Keys (ES256/RS256). We fetch the
    project's public keys from the JWKS endpoint and verify against them.
  * Legacy: a shared HS256 secret. We verify with SUPABASE_JWT_SECRET.

We pick the path from the token's own `alg` header, so either kind works. The
`sub` claim (== auth.uid()) identifies the user.
"""
from __future__ import annotations

from functools import lru_cache

import jwt
from fastapi import Header, HTTPException
from jwt import PyJWKClient

from .config import get_settings

_ASYMMETRIC = {"ES256", "RS256", "ES384", "RS384", "ES512", "RS512"}


@lru_cache
def _jwks_client(url: str) -> PyJWKClient:
    # Cached across requests; PyJWKClient caches the fetched keys internally.
    return PyJWKClient(url, cache_keys=True)


def verify_user(authorization: str = Header(default="")) -> str:
    """FastAPI dependency → returns the authenticated user_id or raises 401."""
    settings = get_settings()
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()

    try:
        alg = jwt.get_unverified_header(token).get("alg")
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail=f"Malformed token: {exc}") from exc

    try:
        if alg in _ASYMMETRIC:
            jwks_url = settings.jwks_url()
            if not jwks_url:
                raise HTTPException(status_code=500, detail="SUPABASE_URL not configured for JWKS verification")
            signing_key = _jwks_client(jwks_url).get_signing_key_from_jwt(token)
            claims = jwt.decode(
                token, signing_key.key, algorithms=list(_ASYMMETRIC), audience="authenticated"
            )
        elif alg == "HS256":
            if not settings.supabase_jwt_secret:
                raise HTTPException(status_code=500, detail="SUPABASE_JWT_SECRET not configured")
            claims = jwt.decode(
                token, settings.supabase_jwt_secret, algorithms=["HS256"], audience="authenticated"
            )
        else:
            raise HTTPException(status_code=401, detail=f"Unsupported token alg: {alg}")
    except HTTPException:
        raise
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail=f"Invalid token: {exc}") from exc

    user_id = claims.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token missing sub claim")
    return user_id
