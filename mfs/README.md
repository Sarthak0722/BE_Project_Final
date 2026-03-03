# MFS — Microservice Failure Simulator

Visualize your microservice dependency graph and simulate cascading failures — powered by historical logs.

---

## Quickstart

### Prerequisites
- Docker + Docker Compose installed
- Port 3000 and 8000 free on your machine

### Run

```bash
git clone <your-repo>
cd mfs
docker compose up --build
```

That's it. Open http://localhost:3000

> The **seed** container runs automatically on first boot and populates ~5000 historical log records so the graph has data to display immediately.

---

## What you'll see

1. **Graph view** — all 7 demo microservices displayed as an interactive directed graph with edge labels showing average latency and error rates.
2. **Click any node** — the right panel shows that service's stats.
3. **Simulate Failure / Simulate Degradation** — the graph re-colours to show predicted cascade impact based on historical log patterns:
   - 🟢 **Green** = Healthy (not affected)
   - 🟡 **Yellow** = Degraded (high latency expected)
   - 🔴 **Red** = Likely Failed (high error rate expected)
   - 🟣 **Purple** = The trigger node you simulated

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│ Demo Services (7x Python/FastAPI)                       │
│   api-gateway → user-service → auth-service             │
│              → order-service → payment-service          │
│                              → inventory-service        │
│                                → warehouse-service      │
└───────────────────┬─────────────────────────────────────┘
                    │ stdout JSON logs
                    ▼
             ┌─────────────┐
             │  Fluent Bit │  (reads Docker log files)
             └──────┬──────┘
                    │ POST /ingest
                    ▼
             ┌─────────────┐      ┌────────────┐
             │   FastAPI   │◄─────│   React    │
             │  + NetworkX │─────►│  Frontend  │
             │  + SQLite   │      │  (port 3000)│
             └─────────────┘      └────────────┘
               (port 8000)
```

---

## API Endpoints

| Method | URL | Description |
|--------|-----|-------------|
| GET | `http://localhost:8000/graph` | Full graph data |
| GET | `http://localhost:8000/graph/refresh` | Force rebuild from logs |
| POST | `http://localhost:8000/simulate` | Run simulation |
| GET | `http://localhost:8000/logs` | Raw log viewer |
| GET | `http://localhost:8000/health` | Health check |

### Simulate example (curl)
```bash
curl -X POST http://localhost:8000/simulate \
  -H "Content-Type: application/json" \
  -d '{"node": "payment-service", "mode": "failure"}'
```

---

## Log Format

All services emit this JSON to stdout:

```json
{
  "timestamp":      "2024-11-01T10:23:45.000Z",
  "service":        "order-service",
  "level":          "INFO",
  "event":          "request",
  "target_service": "payment-service",
  "status":         "success",
  "latency_ms":     142,
  "trace_id":       "abc-123"
}
```

---

## Troubleshooting

**Graph is empty / "No data yet"**
- Wait 30s for seed container to finish
- Check: `docker compose logs seed`
- Or hit: `http://localhost:8000/graph` directly

**Fluent Bit permission error on `/var/lib/docker/containers`**
- This requires Docker socket access. On Linux it works out of the box.
- On Mac/Windows Docker Desktop: the log collection via Fluent Bit may not work (Docker logs are inside the VM). The seed data will still populate the graph.
- If Fluent Bit fails, logs from running services won't be added live — but the seed data is sufficient for a demo.

**Backend not starting**
- Check: `docker compose logs backend`
- SQLite file is stored in a Docker named volume (`sqlite-data`)

---

## File Structure

```
mfs/
├── docker-compose.yml
├── README.md
├── fluent-bit/
│   ├── fluent-bit.conf
│   └── parsers.conf
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── main.py          ← FastAPI app + /ingest endpoint
│   ├── db.py            ← SQLite queries
│   ├── graph_builder.py ← NetworkX graph construction
│   └── simulator.py     ← Failure/degradation prediction
├── frontend/
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx       ← Shell + state management
│       ├── GraphView.jsx ← React Flow canvas
│       └── SidePanel.jsx ← Node inspector + simulation UI
├── seed/
│   ├── Dockerfile
│   └── seed.py          ← Generates ~5000 historical log rows
└── demo-services/        ← 7 identical FastAPI services
    ├── api-gateway/
    ├── order-service/
    ├── user-service/
    ├── payment-service/
    ├── inventory-service/
    ├── auth-service/
    └── warehouse-service/
```
