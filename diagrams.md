# Microservices Failure Simulator (MFS) — Architecture & Design

---

## 1. Component Diagram

```mermaid
graph TD
    subgraph Docker Compose Network ["Docker Compose — mfs-net"]

        subgraph DemoServices ["Demo Microservices (7 containers)"]
            GW[api-gateway]
            OS[order-service]
            US[user-service]
            PS[payment-service]
            IS[inventory-service]
            AS[auth-service]
            WS[warehouse-service]
        end

        subgraph MFSStack ["MFS Stack"]
            FB[Fluent Bit\nLog Collector]
            BE[FastAPI Backend\n:8000]
            FE[React Frontend\n:3000 → Nginx]
            SEED[Seed Container\none-shot]
        end

        subgraph Storage ["Shared Volume — sqlite-data"]
            DB[(SQLite\nlogs.db)]
        end
    end

    GW & OS & US & PS & IS & AS & WS -- "stdout JSON logs\n(json-file driver)" --> FB
    FB -- "POST /ingest\njson_lines" --> BE
    BE <--> DB
    SEED --> DB
    FE -- "GET /graph\nGET /graph/refresh\nPOST /simulate\nGET /logs" --> BE
```

---

## 2. Sequence Diagram — Log Ingestion Flow

```mermaid
sequenceDiagram
    participant Svc as Demo Service
    participant Doc as Docker Runtime
    participant FB  as Fluent Bit
    participant API as FastAPI /ingest
    participant DB  as SQLite

    loop every 3–8 seconds
        Svc ->> Svc: ping() calls downstream
        Svc ->> Doc: print(json.dumps(record)) to stdout
        Doc ->> Doc: writes to /var/lib/docker/containers/<id>/<id>-json.log
    end

    loop every 5 seconds (flush interval)
        FB  ->> Doc: tail container log files
        FB  ->> FB: FILTER grep — keep lines with "service" field
        FB  ->> FB: FILTER parser — extract inner JSON from "log" key
        FB  ->> FB: FILTER grep — discard records with empty target_service
        FB  ->> API: POST /ingest (json_lines batch)
        API ->> API: decode body, split by newline
        API ->> API: unwrap Docker "log" wrapper if present
        API ->> API: validate service + target_service fields
        API ->> DB: INSERT INTO logs (...)
        API -->> FB: {inserted: N}
    end
```

---

## 3. Sequence Diagram — Graph Fetch & Render

```mermaid
sequenceDiagram
    participant UI  as React Frontend
    participant API as FastAPI
    participant GB  as graph_builder.py
    participant DB  as SQLite

    UI  ->> API: GET /graph
    API ->> GB: build_graph()
    GB  ->> DB: get_all_edges()
    DB  -->> GB: edge data
    GB  ->> DB: get_node_stats()
    DB  -->> GB: node stats
    GB  ->> GB: nx.DiGraph()
    GB  -->> API: NetworkX DiGraph G
    API ->> GB: graph_to_payload(G)
    GB  -->> API: {nodes: [...], edges: [...]}
    API -->> UI: JSON payload
    UI  ->> UI: React Flow renders graph
```

---

## 4. Sequence Diagram — Simulation Flow

```mermaid
sequenceDiagram
    participant U   as User
    participant UI  as React Frontend
    participant API as FastAPI
    participant GB  as graph_builder.py
    participant SIM as simulator.py
    participant DB  as SQLite

    U   ->> UI: clicks "Inject Failure"
    UI  ->> API: POST /simulate
    API ->> GB: build_graph()
    GB  ->> DB: get_all_edges() + get_node_stats()
    GB  -->> API: DiGraph G
    API ->> SIM: simulate(G, trigger, mode)

    SIM ->> SIM: nx.descendants()
    SIM ->> SIM: nx.ancestors()

    loop downstream nodes
        SIM ->> DB: get_edge_history()
        SIM ->> SIM: compute error_rate
        SIM ->> SIM: classify()
    end

    SIM -->> API: impacts dict
    API -->> UI: simulation result
    UI  ->> UI: re-color nodes
```

---

## 5. Class Diagram

```mermaid
classDiagram
    class LogRecord {
        +int id
        +str timestamp
        +str service
        +str level
        +str event
        +str target_service
        +str status
        +int latency_ms
        +str trace_id
    }

    class GraphNode {
        +str id
        +int total_calls
        +float avg_latency
        +float error_rate
    }

    class GraphEdge {
        +str source
        +str target
        +int call_count
        +float avg_latency
        +float error_rate
    }

    class SimulationResult {
        +str trigger
        +str mode
        +dict impacts
    }

    class FastAPIBackend
    class GraphBuilder
    class Simulator
    class DBLayer
    class DemoService

    FastAPIBackend --> GraphBuilder
    FastAPIBackend --> Simulator
    FastAPIBackend --> DBLayer
    GraphBuilder --> DBLayer
    Simulator --> DBLayer
```

---

## 6. State Diagram — Frontend Mode Machine

```mermaid
stateDiagram-v2
    [*] --> live
    live --> simulating
    simulating --> sim
    sim --> live
```

---

## 7. ER Diagram — Database Schema

```mermaid
erDiagram
    LOGS {
        INTEGER id PK
        TEXT timestamp
        TEXT service
        TEXT target_service
        TEXT status
        INTEGER latency_ms
    }

    SERVICE_EDGE {
        TEXT service FK
        TEXT target_service FK
        INTEGER call_count
        FLOAT avg_latency
    }

    LOGS ||--o{ SERVICE_EDGE : aggregated_into
```

---

## 8. Activity Diagram — Simulation Algorithm

```mermaid
flowchart TD
    A([POST /simulate]) --> B[build_graph]
    B --> C{trigger in graph?}
    C -- No --> ERR([Return 404])
    C -- Yes --> D[nx.descendants]
    D --> E[compute error rates]
    E --> F[classify impact]
    F --> G([Return impacts])
```

---

## 9. Deployment Diagram

```mermaid
graph TD
    subgraph HostMachine
        subgraph DockerEngine
            subgraph mfsnet
                SQLITEFILE[logs.db]
                GW[api-gateway]
                OS[order-service]
                FB[fluent-bit]
                BE[mfs-backend]
                FE[mfs-frontend]
            end
        end
        BROWSER[Browser]
    end

    GW --> FB
    FB --> BE
    BE --> SQLITEFILE
    FE --> BE
    BROWSER --> FE
```

---