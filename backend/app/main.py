"""FastAPI entry point for the EVOLVV agent service.

Endpoints:
  GET  /health           — liveness + which capabilities are configured.
  POST /chat             — one conversational turn through the LangGraph orchestrator.
  POST /property-lookup   — property intelligence (Census -> FEMA -> Miami-Dade PA).

Auth: /chat and /property-lookup require the app's Supabase access token
(Authorization: Bearer ...), verified against SUPABASE_JWT_SECRET. The Anthropic
key lives only here, server-side.
"""
from __future__ import annotations

import uuid
from typing import Optional

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .agents import finance
from .agents.coordinator import run_transaction
from .auth import verify_user
from .config import get_settings
from .orchestrator import run_turn
from .tools.property_lookup import lookup_property

app = FastAPI(title="EVOLVV AI Agent Service", version="0.1.0")

# The Expo app calls from device/simulator origins; allow all (JWT is the gate).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET", "OPTIONS"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None
    transaction_type: str = "BUY"
    property_id: Optional[str] = None


class PropertyLookupRequest(BaseModel):
    address: str
    unit: Optional[str] = None


class FinanceEstimateRequest(BaseModel):
    property: dict = {}
    profile: Optional[dict] = None


class TransactionRunRequest(BaseModel):
    property_id: str
    transaction_type: str = "BUY"


@app.get("/health")
def health() -> dict:
    s = get_settings()
    return {
        "status": "ok",
        "capabilities": {
            "claude": bool(s.anthropic_api_key),
            "database": bool(s.database_url),
            "auth": bool(s.supabase_jwt_secret),
            "legal_rag": bool(s.pinecone_api_key and s.voyage_api_key),
        },
        "model": s.claude_model,
    }


@app.post("/chat")
def chat(req: ChatRequest, user_id: str = Depends(verify_user)) -> dict:
    session_id = req.session_id or str(uuid.uuid4())
    return run_turn(
        user_id=user_id,
        session_id=session_id,
        message=req.message,
        transaction_type=req.transaction_type,
        property_id=req.property_id,
    )


@app.post("/property-lookup")
def property_lookup(req: PropertyLookupRequest, user_id: str = Depends(verify_user)) -> dict:
    return lookup_property(req.address, req.unit)


@app.post("/finance-estimate")
def finance_estimate(req: FinanceEstimateRequest, user_id: str = Depends(verify_user)) -> dict:
    """Deterministic finance numbers for a property + profile (no LLM). Fast."""
    return finance.estimate(req.profile, req.property)


@app.post("/transaction/run")
def transaction_run(req: TransactionRunRequest, user_id: str = Depends(verify_user)) -> dict:
    """Autonomous "Uber for real estate" run: given a chosen property, the platform
    picks the financing route, assigns professionals, drafts their packets, and
    returns the full TransactionPlan (closing cost, timeline, stages) the app
    animates through. The user makes no decisions. Live where keys exist, else mock."""
    return run_transaction(user_id, req.property_id, req.transaction_type)
