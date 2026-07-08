"""Postgres access to the SAME Supabase database the app uses.

Column shapes come from supabase/migrations/0001_init.sql and src/lib/types.ts —
keep writes compatible so the Expo app reads them unchanged. We connect with the
service role (DATABASE_URL) and scope every query by user_id ourselves, since we
are outside Supabase's RLS.
"""
from __future__ import annotations

import json
from contextlib import contextmanager
from typing import Any, Iterator, Optional

import psycopg
from psycopg.rows import dict_row

from .config import get_settings

# The 12 writable profile fields (user_id + these) — matches types.ts Profile.
PROFILE_FIELDS = [
    "full_name", "dob", "citizenship", "us_status", "annual_income",
    "credit_band", "household", "co_buyer", "goal", "use_type", "move_timeline",
]


@contextmanager
def connection() -> Iterator[psycopg.Connection]:
    settings = get_settings()
    if not settings.database_url:
        raise RuntimeError("DATABASE_URL is not set. Add the Supabase Postgres URI to backend/.env.")
    conn = psycopg.connect(settings.database_url, row_factory=dict_row)
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def get_profile(user_id: str) -> Optional[dict[str, Any]]:
    with connection() as conn:
        row = conn.execute(
            "select * from profiles where user_id = %s", (user_id,)
        ).fetchone()
        return row


def update_profile(
    user_id: str,
    patch: dict[str, Any],
    complexity_score: Optional[int] = None,
    sections_done: Optional[dict[str, bool]] = None,
) -> None:
    """UPDATE the existing profiles row (created by the signup trigger).

    Only whitelisted fields are written. `complexity_score` and merged
    `sections_done` are applied when provided.
    """
    sets: list[str] = []
    values: list[Any] = []
    for field in PROFILE_FIELDS:
        if field in patch:
            sets.append(f"{field} = %s")
            values.append(patch[field])
    if complexity_score is not None:
        sets.append("complexity_score = %s")
        values.append(complexity_score)
    if sections_done is not None:
        # merge into existing jsonb
        sets.append("sections_done = coalesce(sections_done, '{}'::jsonb) || %s::jsonb")
        values.append(json.dumps(sections_done))
    if not sets:
        return
    sets.append("updated_at = now()")
    values.append(user_id)
    with connection() as conn:
        conn.execute(
            f"update profiles set {', '.join(sets)} where user_id = %s", values
        )


def get_active_journey(user_id: str) -> Optional[dict[str, Any]]:
    with connection() as conn:
        return conn.execute(
            "select * from journeys where user_id = %s order by id desc limit 1",
            (user_id,),
        ).fetchone()


def get_property(property_id: str, user_id: str) -> Optional[dict[str, Any]]:
    with connection() as conn:
        return conn.execute(
            "select * from properties where id = %s and user_id = %s",
            (property_id, user_id),
        ).fetchone()


def list_experts() -> list[dict[str, Any]]:
    """Read the seeded, read-only experts directory (the handoff surface).

    Used by the autonomous coordinator to auto-assign professionals; the user
    never sees this directory, so no user scoping is needed.
    """
    with connection() as conn:
        return conn.execute("select * from experts order by role, sort").fetchall()


def list_services() -> list[dict[str, Any]]:
    """Read the seeded cost-transparency services (illustrative role prices)."""
    with connection() as conn:
        return conn.execute("select * from services order by sort").fetchall()
