"""Central configuration, loaded from backend/.env.

Every secret lives here and is read from the environment — nothing is hard-coded
and nothing is shipped to the client. The service boots even when optional keys
(Anthropic / Pinecone / Voyage) are absent so scaffolding and deterministic code
can run before a key is provisioned; endpoints that need a key fail per-request.
"""
from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Anthropic
    anthropic_api_key: str = ""
    claude_model: str = "claude-opus-4-8"

    # Supabase Postgres (data plane) + auth
    database_url: str = ""
    supabase_jwt_secret: str = ""       # legacy HS256 shared secret (fallback)
    supabase_url: str = ""              # e.g. https://<ref>.supabase.co — for JWKS (ES256/RS256)

    def jwks_url(self) -> str:
        base = self.supabase_url.rstrip("/")
        return f"{base}/auth/v1/.well-known/jwks.json" if base else ""

    # Legal RAG
    pinecone_api_key: str = ""
    pinecone_index: str = "evolvv-legal"
    voyage_api_key: str = ""

    # Optional data-source keys. Live mortgage rates (FRED) and all Miami-Dade
    # property layers are KEYLESS; these only unlock extra live sources.
    hud_api_token: str = ""  # huduser.gov FHA loan-limit API (optional)


@lru_cache
def get_settings() -> Settings:
    return Settings()
