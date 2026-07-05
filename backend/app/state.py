"""Shared AgentState — the typed object every agent node reads and writes.

Mirrors scope section 9.2. Agents are LangGraph nodes with the signature
`def run(state: AgentState) -> AgentState` (or an async variant); each returns a
partial update dict that LangGraph merges into the state. Keep this schema stable:
the three agents are built in parallel against it.
"""
from __future__ import annotations

from typing import Any, Literal, Optional, TypedDict

TransactionType = Literal["BUY", "SELL", "LEASE", "REFINANCE"]
FlagSeverity = Literal["low", "medium", "high"]


class Flag(TypedDict, total=False):
    agent: str            # "persona" | "finance" | "legal" | "inventory"
    code: str             # stable machine code, e.g. "foreign_buyer", "sb264"
    title: str
    detail: str
    severity: FlagSeverity
    routing: Optional[str]  # professional role to route to, if any
    citation: Optional[str]  # required for any legal claim; None otherwise


class Message(TypedDict):
    role: Literal["user", "assistant"]
    content: str


class AgentState(TypedDict, total=False):
    # identity / session
    user_id: str
    session_id: str
    transaction_type: TransactionType

    # conversation
    conversation_history: list[Message]
    intent: str  # set by the router: which agent(s) to invoke

    # per-agent context (each agent fills its own slot)
    icp_profile: dict[str, Any]      # Persona output (matches profiles table)
    current_property: dict[str, Any]  # Inventory / property_lookup output
    fi_context: dict[str, Any]        # Finance computed values
    legal_context: dict[str, Any]     # Legal cited chunks + assessment

    # cross-agent
    flags: list[Flag]

    # output
    answer: str            # synthesized user-facing text for this turn
    output_summary: dict[str, Any]  # accumulating readiness summary
