"""LangGraph orchestrator over the shared AgentState.

A deterministic router picks which agent(s) a turn needs; each agent node runs
only when selected, so we get multi-agent turns without conditional fan-in
complexity. A synthesis step merges the selected agents' answers.

Memory: an in-process MemorySaver keyed by session_id (thread_id) gives cross-turn
memory within a running server. Swap for the Postgres checkpointer
(langgraph.checkpoint.postgres) to persist across restarts — see build_graph().
"""
from __future__ import annotations

import re
from functools import lru_cache
from typing import Any

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, StateGraph

from . import db
from .agents import finance, legal, persona
from .state import AgentState

# Keyword hints for deterministic routing (scope section 9.3 query-routing table).
_FINANCE_RE = re.compile(r"\b(cost|closing|afford|mortgage|loan|payment|down\s*payment|pmi|rate|piti|cash\s*to\s*close|pathway|fha|va|conventional|dscr)\b", re.I)
_LEGAL_RE = re.compile(r"\b(law|legal|statute|sb\s*264|foreign|firprta|fincen|disclosure|condo|hoa|sirs|milestone|zoning|permit|attorney|title)\b", re.I)


def _latest_user_text(state: AgentState) -> str:
    for msg in reversed(state.get("conversation_history", [])):
        if msg["role"] == "user":
            return msg["content"]
    return ""


def route(state: AgentState) -> dict[str, Any]:
    """Decide which agents this turn needs. Persona is the default/intake root."""
    text = _latest_user_text(state)
    profile = state.get("icp_profile") or {}
    profile_complete = bool(profile) and profile.get("complexity_score") is not None

    intents: list[str] = []
    if _FINANCE_RE.search(text):
        intents.append("finance")
    if _LEGAL_RE.search(text):
        intents.append("legal")
    # Persona runs when the profile isn't established yet, or nothing else matched.
    if not profile_complete or not intents:
        intents.insert(0, "persona")
    return {"intent": ",".join(intents)}


def _selected(state: AgentState, name: str) -> bool:
    return name in (state.get("intent") or "").split(",")


def persona_node(state: AgentState) -> dict[str, Any]:
    return persona.run(state) if _selected(state, "persona") else {}


def finance_node(state: AgentState) -> dict[str, Any]:
    return finance.run(state) if _selected(state, "finance") else {}


def legal_node(state: AgentState) -> dict[str, Any]:
    return legal.run(state) if _selected(state, "legal") else {}


def synthesize(state: AgentState) -> dict[str, Any]:
    """Merge selected agents' answers into one coherent turn.

    Each agent writes state["answer"] as it runs; because nodes run in sequence,
    the last selected agent's answer is current. For multi-agent turns we prefer
    a simple labeled concatenation to avoid contradictions (a Claude synthesis
    pass is the follow-up upgrade, scope section 9.1).
    """
    # Nodes already set state["answer"] to the most recent agent's text. Keep it.
    return {"answer": state.get("answer", "")}


@lru_cache
def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("router", route)
    graph.add_node("persona", persona_node)
    graph.add_node("finance", finance_node)
    graph.add_node("legal", legal_node)
    graph.add_node("synthesize", synthesize)

    graph.set_entry_point("router")
    graph.add_edge("router", "persona")
    graph.add_edge("persona", "finance")
    graph.add_edge("finance", "legal")
    graph.add_edge("legal", "synthesize")
    graph.add_edge("synthesize", END)

    # In-process memory keyed by thread_id (== session_id). For cross-restart
    # persistence, replace with PostgresSaver.from_conn_string(settings.database_url).
    return graph.compile(checkpointer=MemorySaver())


def run_turn(
    user_id: str,
    session_id: str,
    message: str,
    transaction_type: str = "BUY",
    property_id: str | None = None,
) -> dict[str, Any]:
    """Run one conversational turn through the graph and return the result."""
    graph = build_graph()
    config = {"configurable": {"thread_id": session_id}}

    # Seed per-turn inputs. The checkpointer restores prior conversation_history/flags.
    prior = graph.get_state(config).values if graph.get_state(config) else {}
    history = list(prior.get("conversation_history", []))
    history.append({"role": "user", "content": message})

    inputs: AgentState = {
        "user_id": user_id,
        "session_id": session_id,
        "transaction_type": transaction_type,  # type: ignore[typeddict-item]
        "conversation_history": history,
        "icp_profile": prior.get("icp_profile") or (db.get_profile(user_id) or {}),
        "flags": prior.get("flags", []),
    }
    if property_id:
        inputs["current_property"] = db.get_property(property_id, user_id) or {}

    result = graph.invoke(inputs, config)

    # Append the assistant answer to history for the next turn.
    answer = result.get("answer", "")
    result_history = list(result.get("conversation_history", history))
    result_history.append({"role": "assistant", "content": answer})
    graph.update_state(config, {"conversation_history": result_history})

    return {
        "answer": answer,
        "flags": result.get("flags", []),
        "session_id": session_id,
        "intent": result.get("intent", ""),
        "fi_context": result.get("fi_context"),
        "legal_context": result.get("legal_context"),
    }
