# Project Requirement Document
## Microservice Failure Simulator (MFS)

**Version:** 1.0 — Bare Minimum Product (BMP)
**Status:** Draft

---

## 1. Problem Statement

Current microservice graph monitoring tools are powerful but largely passive — they show the current state of a system but do not help engineers (especially junior ones) predict or understand the *cascading effects* of a failure or degradation in any single service. A senior engineer can mentally trace the impact of a failure through a dependency graph; a junior engineer typically cannot.

This tool solves that by letting any engineer "fail" or "degrade" a node in a simulated clone of their real system and immediately see the predicted downstream impact — powered by historical logs rather than manual modeling.

---

## 2. Goals (Bare Minimum Product)

1. **Ingest standardized logs** from all Dockerized microservices and build a live dependency graph from them.
2. **Visualize the dependency graph** in a simple, interactive UI.
3. **Simulate failure or degradation** of any node and display the predicted effect on the rest of the system based on historical log patterns.

Out of scope for BMP: alerting, real-time streaming, authentication, multi-tenant support, advanced ML models.

---

## 3. System Overview

```mermaid
graph TD
    A[Docker Services] -->|Standardized Logs via stdout| B[Log Collector - Fluent Bit]
    B --> C[Log Storage - SQLite]
    C --> D[Analyzer Service - Python/FastAPI]
    D --> E[Graph API]
    E --> F[Frontend - React + React Flow]
    F -->|User triggers failure/degradation| E
    E -->|Simulation result| F
```

---

## 4. Log Format Standard

All services **must** emit logs to stdout in the following JSON format. This is enforced by the team — all services in the demo system will be written or configured to produce this format.

```json
{
  "timestamp": "2024-11-01T10:23:45.123Z",
  "service": "order-service",
  "level": "INFO",
  "event": "request",
  "target_service": "payment-service",
  "status": "success",
  "latency_ms": 142,
  "trace_id": "abc-123-xyz"
}
```

### Field Definitions

| Field | Type | Description |
|---|---|---|
| `timestamp` | ISO 8601 string | When the event occurred |
| `service` | string | Name of the emitting service |
| `level` | enum | `INFO`, `WARN`, `ERROR` |
| `event` | enum | `request`, `response`, `error` |
| `target_service` | string or null | The downstream service being called (null if none) |
| `status` | enum | `success`, `timeout`, `error` |
| `latency_ms` | integer | Response time in milliseconds |
| `trace_id` | string | Shared ID across a single request chain |

---

## 5. Tech Stack

| Layer | Technology | Reason |
|---|---|---|
| Log Collection | **Fluent Bit** | Lightweight Docker-native log shipper, zero code needed |
| Log Storage | **SQLite** | Zero-config, single file, sufficient for BMP scale |
| Backend / API | **Python + FastAPI** | Fast to write, great for graph logic and data analysis |
| Graph Analysis | **NetworkX** (Python lib) | Purpose-built graph library, no extra infra needed |
| Frontend | **React + React Flow** | React Flow is purpose-built for interactive node graphs |
| Containerization | **Docker + Docker Compose** | Entire stack runs with one `docker compose up` |

No message broker, no cloud services, no external databases — everything runs locally via Docker Compose.

---

## 6. Architecture

### 6.1 Component Diagram

```mermaid
graph LR
    subgraph Docker Network
        subgraph Demo Microservices
            SvcA[Service A]
            SvcB[Service B]
            SvcC[Service C]
        end

        subgraph MFS Stack
            FB[Fluent Bit\nLog Collector]
            DB[(SQLite\nLog Store)]
            API[FastAPI\nBackend]
            FE[React\nFrontend]
        end
    end

    SvcA -- stdout logs --> FB
    SvcB -- stdout logs --> FB
    SvcC -- stdout logs --> FB
    FB -- parsed JSON logs --> DB
    DB -- SQL queries --> API
    API -- REST JSON --> FE
    FE -- simulate failure --> API
```

### 6.2 Data Flow

```mermaid
sequenceDiagram
    participant Svc as Microservice
    participant FB as Fluent Bit
    participant DB as SQLite
    participant API as FastAPI
    participant FE as React UI

    Svc->>FB: stdout JSON log
    FB->>DB: INSERT log record

    FE->>API: GET /graph
    API->>DB: Query all call edges + latencies
    API-->>FE: Graph nodes + edges with weights

    FE->>API: POST /simulate {node: "order-service", mode: "failure"}
    API->>DB: Query historical patterns for this node
    API-->>FE: Predicted impact per downstream node
```

---

## 7. Backend Design

### 7.1 Dependency Extraction Logic

From the log table, the analyzer builds the graph by:

1. Querying all rows where `target_service` is not null.
2. Creating a directed edge from `service → target_service` for each unique pair.
3. Annotating each edge with:
   - **average latency** (normal baseline)
   - **p95 latency**
   - **error rate** (% of logs with `status = error`)
   - **call volume** (total count)

### 7.2 Simulation Logic

When the user triggers a simulation on node X with mode `failure` or `degradation`:

1. Find all edges in the graph where X is the source or an upstream ancestor.
2. For each downstream node Y reachable from X:
   - **Failure mode:** Look at historical error rates when X previously failed (logs where `status = error` from X to Y). Predict Y's likely status.
   - **Degradation mode:** Look at historical latency distributions when X had high latency. Compute the expected added latency for Y.
3. Return a prediction payload with each affected node labeled as: `healthy`, `degraded`, or `likely_failed` with a confidence level (percentage based on historical frequency).

This is purely statistical — no ML model needed for BMP.

### 7.3 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/graph` | Returns all nodes and edges with metadata |
| `GET` | `/graph/refresh` | Re-analyzes logs and rebuilds the graph |
| `POST` | `/simulate` | Accepts `{ node, mode }`, returns impact prediction |
| `GET` | `/logs?service=X&limit=100` | Raw log viewer for debugging |

---

## 8. Frontend Design

### 8.1 UI Layout

```mermaid
graph TD
    UI[Main Screen]
    UI --> G[Interactive Graph Canvas - React Flow]
    UI --> P[Side Panel]
    P --> NI[Node Info: name, avg latency, error rate]
    P --> SC[Simulation Controls: Fail / Degrade button]
    P --> IR[Impact Results: list of affected services + predicted state]
```

### 8.2 Node States (Color Coding)

| State | Color | Description |
|---|---|---|
| Healthy | Green | Normal, unaffected |
| Degraded | Yellow/Orange | High latency predicted |
| Likely Failed | Red | High error rate predicted |
| Simulated (trigger node) | Dark Red / Black | The node the user chose to fail |

### 8.3 Interaction Flow

1. User opens the app → graph loads automatically from `/graph`.
2. User clicks any node → side panel shows node stats.
3. User clicks **"Simulate Failure"** or **"Simulate Degradation"** → calls `/simulate`.
4. Graph re-renders with color-coded impact on affected nodes.
5. User clicks **"Reset"** → graph returns to normal state.

---

## 9. Docker Compose Setup

The full stack (including demo microservices) will be runnable with a single command.

```mermaid
graph TD
    DC[docker-compose.yml]
    DC --> FB[fluent-bit container]
    DC --> API[fastapi-backend container]
    DC --> FE[react-frontend container]
    DC --> SvcA[demo-service-a container]
    DC --> SvcB[demo-service-b container]
    DC --> SvcC[demo-service-c container]
    FB --> VOL[(sqlite volume\nshared between fluent-bit and api)]
    API --> VOL
```

- All demo services share a Docker log driver that routes to Fluent Bit.
- SQLite file is in a named Docker volume shared between the Fluent Bit container and the FastAPI container.
- Frontend container is a simple Nginx serving the React build.

---

## 10. Demo Microservices (For BMP Showcase)

To demonstrate the system, we build a small fake microservice ecosystem:

| Service | Calls | Purpose |
|---|---|---|
| `api-gateway` | `user-service`, `order-service` | Entry point |
| `order-service` | `payment-service`, `inventory-service` | Handles orders |
| `user-service` | `auth-service` | Handles user profiles |
| `payment-service` | _(none)_ | Leaf node |
| `inventory-service` | `warehouse-service` | Checks stock |
| `auth-service` | _(none)_ | Leaf node |
| `warehouse-service` | _(none)_ | Leaf node |

Each service is a minimal Python/FastAPI app that makes HTTP calls to its dependencies and logs every call in the standardized format. A load generator script will pre-populate the SQLite DB with realistic historical log data before the demo.

---

## 11. Project File Structure

```
mfs/
├── docker-compose.yml
├── fluent-bit/
│   └── fluent-bit.conf
├── backend/
│   ├── Dockerfile
│   ├── main.py              # FastAPI app
│   ├── graph_builder.py     # NetworkX graph construction from logs
│   ├── simulator.py         # Failure/degradation prediction logic
│   └── db.py                # SQLite queries
├── frontend/
│   ├── Dockerfile
│   ├── src/
│   │   ├── App.jsx
│   │   ├── GraphView.jsx    # React Flow canvas
│   │   └── SidePanel.jsx    # Node info + simulation controls
│   └── package.json
└── demo-services/
    ├── api-gateway/
    ├── order-service/
    ├── payment-service/
    └── ...
```

---

## 12. Milestones (BMP Release Plan)

| # | Milestone | Deliverable |
|---|---|---|
| 1 | Log standard defined | This PRD + log schema |
| 2 | Demo services running | 7 services emitting standardized logs via Docker Compose |
| 3 | Log collection working | Fluent Bit → SQLite pipeline verified |
| 4 | Graph API working | `/graph` returns correct nodes and edges |
| 5 | Simulation logic working | `/simulate` returns meaningful predictions |
| 6 | Frontend graph renders | React Flow displays graph correctly |
| 7 | Simulation UI working | User can click, fail a node, see color-coded impact |
| 8 | End-to-end demo ready | Full `docker compose up` → live demo |

---

## 13. Assumptions & Constraints

- All microservices are containerized with Docker.
- Log format is controlled by us — all demo services will emit the standard format.
- Scale target is a demo environment only (< 20 services, < 1M log rows).
- No authentication or multi-user support needed for BMP.
- Simulation predictions are statistical (history-based), not real-time or ML-based.
- SQLite is sufficient for BMP; can be swapped for PostgreSQL later if needed.

---

*End of PRD v1.0*