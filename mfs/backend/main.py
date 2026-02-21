from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import json

from db import init_db, insert_log, get_logs
from graph_builder import build_graph, graph_to_payload
from simulator import simulate

app = FastAPI(title="MFS Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()


# ── /ingest ──────────────────────────────────────────────────────────────────
# Fluent Bit posts logs here as json_lines (one JSON object per line).
@app.post("/ingest")
async def ingest(request: Request):
    body = await request.body()
    lines = body.decode("utf-8").strip().split("\n")
    inserted = 0
    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            record = json.loads(line)
            # Fluent Bit wraps payload; the actual log is in the "log" key
            # if it went through the docker parser. Try to unwrap it.
            if "log" in record and isinstance(record["log"], str):
                try:
                    inner = json.loads(record["log"])
                    record = inner
                except Exception:
                    pass
            if record.get("service") and record.get("target_service"):
                insert_log(record)
                inserted += 1
        except Exception:
            pass  # skip malformed lines silently
    return {"inserted": inserted}


# ── /graph ───────────────────────────────────────────────────────────────────
@app.get("/graph")
def get_graph():
    G = build_graph()
    return graph_to_payload(G)


@app.get("/graph/refresh")
def refresh_graph():
    G = build_graph()
    return graph_to_payload(G)


# ── /simulate ────────────────────────────────────────────────────────────────
class SimulateRequest(BaseModel):
    node: str
    mode: str  # "failure" | "degradation"


@app.post("/simulate")
def run_simulation(body: SimulateRequest):
    if body.mode not in ("failure", "degradation"):
        raise HTTPException(status_code=400, detail="mode must be 'failure' or 'degradation'")
    G = build_graph()
    result = simulate(G, body.node, body.mode)
    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])
    return result


# ── /logs ────────────────────────────────────────────────────────────────────
@app.get("/logs")
def get_log_records(service: Optional[str] = None, limit: int = 100):
    return get_logs(service=service, limit=min(limit, 1000))


# ── /health ──────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}
