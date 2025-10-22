# Arquitectura - Proyecto Integrador v1.3

Este documento describe la arquitectura técnica del Proyecto Integrador, incluyendo diagramas de componentes, flujos de datos y decisiones de diseño.

---

## Visión General del Sistema

El Proyecto Integrador es una aplicación full-stack que implementa un patrón de microservicios con API Gateway, cache distribuido y frontend desacoplado.

### Stack Tecnológico

- **Frontend**: Angular 17 + Nginx
- **API Gateway**: Kong 3.4
- **Backend**: Spring Boot 3.5.6 (Java 17)
- **Cache**: Redis 7
- **Base de Datos**: PostgreSQL 15
- **Containerización**: Docker + Docker Compose

---

## Diagrama de Arquitectura

```mermaid
graph TB
    subgraph "Cliente"
        Browser[Navegador Web]
    end

    subgraph "Capa de Presentación"
        Angular[Angular Frontend<br/>:4200<br/>nginx:alpine]
    end

    subgraph "API Gateway"
        Kong[Kong Gateway<br/>:8000 Proxy<br/>:8001 Admin<br/>:8002 Manager]
    end

    subgraph "Capa de Aplicación"
        App[Spring Boot API<br/>:8080<br/>Java 17 JRE Alpine]
    end

    subgraph "Capa de Datos"
        Redis[(Redis Cache<br/>:6379<br/>TTL: 60s)]
        DB[(PostgreSQL<br/>:5432<br/>apidb)]
    end

    subgraph "Infraestructura Kong"
        KongDB[(Kong Database<br/>PostgreSQL)]
    end

    Browser -->|HTTP| Angular
    Angular -->|REST API| Kong
    Kong -->|Routing| App
    App -->|Cache Check| Redis
    App -->|Persist| DB
    Kong -.->|Config| KongDB

    style Browser fill:#e1f5ff
    style Angular fill:#b3e5fc
    style Kong fill:#81d4fa
    style App fill:#4fc3f7
    style Redis fill:#ffe0b2
    style DB fill:#ffb74d
    style KongDB fill:#ffcc80
```

---

## Diagrama de Contenedores Docker

```mermaid
graph TB
    subgraph Network["Docker Network: app-network"]
        subgraph Frontend_Layer["Frontend Layer"]
            FE[angular-frontend<br/>Image: custom<br/>Port: 4200:80]
        end

        subgraph Gateway_Layer["Gateway Layer"]
            KONG[kong-gateway<br/>Image: kong:3.4<br/>Ports: 8000,8001,8002]
            KONGDB[(kong-postgres<br/>Image: postgres:15-alpine<br/>Internal)]
        end

        subgraph App_Layer["Application Layer"]
            APP[springboot-api<br/>Image: custom<br/>Port: 8080]
        end

        subgraph Data_Layer["Data Layer"]
            REDIS[(redis-cache<br/>Image: redis:7-alpine<br/>Port: 6379)]
            POSTGRES[(postgres-db<br/>Image: postgres:15-alpine<br/>Port: 5432)]
        end
    end

    FE -.->|depends_on| KONG
    APP -.->|depends_on| REDIS
    APP -.->|depends_on| POSTGRES
    KONG -.->|depends_on| KONGDB

    FE -->|HTTP| KONG
    KONG -->|Proxy| APP
    APP -->|Cache| REDIS
    APP -->|Persist| POSTGRES

    style FE fill:#b3e5fc
    style KONG fill:#81d4fa
    style APP fill:#4fc3f7
    style REDIS fill:#ffe0b2
    style POSTGRES fill:#ffb74d
    style KONGDB fill:#ffcc80
```

---

## Flujo de Datos - Operación GET con Cache

```mermaid
sequenceDiagram
    participant C as Cliente<br/>(Browser)
    participant F as Angular<br/>Frontend
    participant K as Kong<br/>Gateway
    participant A as Spring Boot<br/>API
    participant R as Redis<br/>Cache
    participant D as PostgreSQL<br/>Database

    C->>F: GET /users
    F->>K: GET /api/users
    K->>A: Forward request

    A->>R: GET users:all

    alt Cache HIT
        R-->>A: Return cached data
        Note over A,R: Cache válido (< 60s)
        A-->>K: 200 OK + JSON
        Note over A: Log: Cache HIT
    else Cache MISS
        R-->>A: null (no existe)
        A->>D: SELECT * FROM users
        D-->>A: ResultSet
        A->>R: SETEX users:all 60 [data]
        Note over R: TTL: 60 segundos
        A-->>K: 200 OK + JSON
        Note over A: Log: Cache MISS
    end

    K-->>F: 200 OK + JSON
    F-->>C: Render users list
```

---

## Flujo de Datos - Operación POST (Invalidación de Cache)

```mermaid
sequenceDiagram
    participant C as Cliente<br/>(Browser)
    participant F as Angular<br/>Frontend
    participant K as Kong<br/>Gateway
    participant A as Spring Boot<br/>API
    participant R as Redis<br/>Cache
    participant D as PostgreSQL<br/>Database

    C->>F: Submit new user
    F->>K: POST /api/users<br/>{nombre, email}
    K->>A: Forward request

    A->>D: INSERT INTO users...
    D-->>A: User created (ID)

    A->>R: DEL users:all
    Note over A,R: Invalidar cache
    R-->>A: OK

    A-->>K: 201 Created + JSON
    Note over A: Log: Cache EVICT
    K-->>F: 201 Created + JSON
    F-->>C: Show success message
```

---

## Arquitectura Multi-Stage Build

```mermaid
graph LR
    subgraph "Stage 1: Build (Maven)"
        M1[maven:3.9.6-alpine]
        M2[Copy pom.xml]
        M3[mvn dependency]
        M4[Copy src/]
        M5[mvn package]
        M6[target/*.jar]

        M1 --> M2
        M2 --> M3
        M3 --> M4
        M4 --> M5
        M5 --> M6
    end

    subgraph "Stage 2: Runtime (JRE)"
        R1[eclipse-temurin:17-jre-alpine]
        R2[Create non-root user]
        R3[COPY --from=build]
        R4[Set JAVA_OPTS]
        R5[HEALTHCHECK]
        R6[Final Image<br/>~200MB]

        R1 --> R2
        R2 --> R3
        R3 --> R4
        R4 --> R5
        R5 --> R6
    end

    M6 -.->|Copy JAR only| R3

    style M1 fill:#f9f,stroke:#333
    style M6 fill:#fcf,stroke:#333
    style R1 fill:#9f9,stroke:#333
    style R6 fill:#6f6,stroke:#333,stroke-width:3px
```

**Beneficios:**
- Stage 1 (~800MB): Descartado después del build
- Stage 2 (~200MB): Imagen final optimizada
- Reducción: **75% del tamaño**

---

## Capas de la Imagen Docker

```mermaid
graph TB
    subgraph "Imagen Final: springboot-api:1.3"
        L1[Base: eclipse-temurin:17-jre-alpine<br/>~150MB]
        L2[Sistema: adduser + permisos<br/>~5MB]
        L3[Aplicación: app.jar<br/>~45MB]
        L4[Metadata: LABELS + ENV<br/>< 1MB]
        L5[Health Check: wget config<br/>< 1MB]

        L1 --> L2
        L2 --> L3
        L3 --> L4
        L4 --> L5
    end

    style L1 fill:#e3f2fd
    style L2 fill:#bbdefb
    style L3 fill:#90caf9
    style L4 fill:#64b5f6
    style L5 fill:#42a5f5
```

---

## Red Docker: app-network

```mermaid
graph TB
    subgraph "Docker Network: app-network (bridge)"
        subgraph "DNS Interno"
            DNS[Docker DNS<br/>Name Resolution]
        end

        APP[springboot-api]
        FE[angular-frontend]
        KONG[kong-gateway]
        DB[postgres-db]
        REDIS[redis-cache]
        KONGDB[kong-postgres]

        APP -.->|Resolve: db| DNS
        APP -.->|Resolve: redis| DNS
        KONG -.->|Resolve: app| DNS
        KONG -.->|Resolve: kong-db| DNS

        APP -->|jdbc:postgresql://db:5432| DB
        APP -->|redis://redis:6379| REDIS
        KONG -->|http://app:8080| APP
        FE -->|http://kong:8000| KONG
    end

    Host[Host Network<br/>Mapped Ports]

    Host -->|8080| APP
    Host -->|4200| FE
    Host -->|8000,8001,8002| KONG
    Host -->|5432| DB
    Host -->|6379| REDIS

    style DNS fill:#fff9c4
    style Host fill:#f3e5f5
```

**Características:**
- DNS automático por nombre de container
- Comunicación interna sin exponer puertos
- Aislamiento de red completo

---

## Volúmenes Persistentes

```mermaid
graph LR
    subgraph "Docker Host"
        subgraph "Named Volumes"
            V1[postgres-data]
            V2[redis-data]
            V3[kong-data]
        end

        subgraph "Containers"
            C1[postgres-db]
            C2[redis-cache]
            C3[kong-postgres]
        end

        V1 -.->|Mount| C1
        V2 -.->|Mount| C2
        V3 -.->|Mount| C3

        C1 -->|/var/lib/postgresql/data| V1
        C2 -->|/data| V2
        C3 -->|/var/lib/postgresql/data| V3
    end

    style V1 fill:#ffccbc
    style V2 fill:#ffe0b2
    style V3 fill:#fff9c4
```

**Persistencia:**
- `postgres-data`: Base de datos principal (apidb)
- `redis-data`: Cache AOF (Append-Only File)
- `kong-data`: Configuración de Kong

---

## Seguridad: Capas de Protección

```mermaid
graph TB
    subgraph "Modelo de Seguridad"
        L1[1. Network Isolation<br/>app-network aislada]
        L2[2. API Gateway<br/>Kong + CORS + Rate Limiting]
        L3[3. Non-Root User<br/>spring:1001]
        L4[4. Health Checks<br/>Actuator endpoints]
        L5[5. Imagen Alpine<br/>Superficie mínima]
        L6[6. Vulnerability Scanning<br/>Trivy CVE detection]

        L1 --> L2
        L2 --> L3
        L3 --> L4
        L4 --> L5
        L5 --> L6
    end

    style L1 fill:#c8e6c9
    style L2 fill:#a5d6a7
    style L3 fill:#81c784
    style L4 fill:#66bb6a
    style L5 fill:#4caf50
    style L6 fill:#388e3c
```

---

## Proceso de Inicialización

```mermaid
sequenceDiagram
    participant DC as docker compose up
    participant Net as app-network
    participant KDB as kong-postgres
    participant KB as kong-bootstrap
    participant K as kong-gateway
    participant DB as postgres-db
    participant R as redis-cache
    participant A as springboot-api
    participant F as angular-frontend

    DC->>Net: Create network

    par Databases
        DC->>KDB: Start
        DC->>DB: Start
        DC->>R: Start
    end

    Note over KDB: Wait for health check
    KDB-->>KB: Healthy

    DC->>KB: Start (migrations)
    KB->>KDB: Bootstrap Kong schema
    Note over KB: Exit 0

    KB-->>K: Migrations completed
    DC->>K: Start

    par Application Layer
        DC->>A: Start
        Note over A: Wait for DB + Redis
        A->>DB: Test connection
        A->>R: Test connection
    end

    K-->>F: Gateway ready
    DC->>F: Start

    Note over F: All services healthy
```

---

## Endpoints y Responsabilidades

| Servicio | Puerto | Responsabilidad | Health Check |
|----------|--------|-----------------|--------------|
| **angular-frontend** | 4200 | Interfaz de usuario, presentación | nginx health |
| **kong-gateway** | 8000 | Proxy público (entrada principal) | kong health |
| **kong-gateway** | 8001 | Admin API (configuración) | - |
| **kong-gateway** | 8002 | Kong Manager OSS (UI admin) | - |
| **springboot-api** | 8080 | Lógica de negocio, CRUD | /actuator/health |
| **postgres-db** | 5432 | Persistencia de datos | pg_isready |
| **redis-cache** | 6379 | Cache de consultas (TTL: 60s) | redis-cli ping |
| **kong-postgres** | 5432 | Configuración de Kong | pg_isready |

---

## Patrones de Diseño Implementados

### 1. API Gateway Pattern
- **Implementación**: Kong Gateway
- **Beneficio**: Punto único de entrada, CORS, rate limiting, logging centralizado

### 2. Cache-Aside Pattern
- **Implementación**: Spring Cache + Redis
- **Flujo**:
  1. Check cache
  2. If miss → query DB + store in cache
  3. If hit → return from cache

### 3. Multi-Stage Build Pattern
- **Implementación**: Dockerfile con 2 stages
- **Beneficio**: Imágenes pequeñas, seguras y rápidas

### 4. Health Check Pattern
- **Implementación**: Spring Actuator + Docker HEALTHCHECK
- **Beneficio**: Auto-healing, monitoring

### 5. Service Mesh (Light)
- **Implementación**: Docker Compose + custom network
- **Beneficio**: Service discovery, DNS interno

---

## Evolución de Arquitectura

```mermaid
graph LR
    V10[v1.0<br/>Monolito<br/>In-Memory] --> V11[v1.1<br/>+ PostgreSQL<br/>Persistencia]
    V11 --> V12[v1.2<br/>+ Redis + Kong<br/>+ Angular]
    V12 --> V13[v1.3<br/>+ Seguridad<br/>+ Optimización]
    V13 -.-> V20[v2.0<br/>Kubernetes<br/>Migration]

    style V10 fill:#ffebee
    style V11 fill:#fff9c4
    style V12 fill:#e1f5fe
    style V13 fill:#c8e6c9
    style V20 fill:#f3e5f5
```

---

## Decisiones de Arquitectura

### ¿Por qué Kong y no Nginx?
- ✅ Admin API REST (fácil configuración)
- ✅ Plugins (CORS, rate limiting, auth)
- ✅ Kong Manager OSS (UI visual)
- ✅ Preparación para Kubernetes (Kong Ingress)

### ¿Por qué Redis y no Memcached?
- ✅ Persistencia (AOF)
- ✅ Estructuras de datos avanzadas
- ✅ Pub/Sub (futuro)
- ✅ Integración nativa con Spring

### ¿Por qué PostgreSQL y no MySQL?
- ✅ JSON nativo (extensibilidad futura)
- ✅ ACID completo
- ✅ Estándar en ecosistema Kong
- ✅ Open source sin restricciones

### ¿Por qué Alpine y no Ubuntu?
- ✅ Tamaño: 5MB vs 70MB base
- ✅ Superficie de ataque mínima
- ✅ Menos vulnerabilidades CVE
- ✅ Startup más rápido

---

## Métricas de Performance

| Métrica | Valor | Objetivo |
|---------|-------|----------|
| Startup time (cold) | ~15s | < 30s |
| Startup time (warm) | ~5s | < 10s |
| GET /api/users (cache hit) | ~10ms | < 50ms |
| GET /api/users (cache miss) | ~200ms | < 500ms |
| POST /api/users | ~150ms | < 300ms |
| Imagen Docker | ~200MB | < 300MB |
| Memoria (app) | ~400MB | < 512MB |

---

## Referencias

- [Spring Boot Documentation](https://docs.spring.io/spring-boot/)
- [Kong Gateway Documentation](https://docs.konghq.com/gateway/)
- [Redis Cache Docs](https://redis.io/docs/latest/)
- [Docker Multi-Stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [PostgreSQL Best Practices](https://www.postgresql.org/docs/current/index.html)
- [Mermaid](https://mermaid.js.org/)

---

**Autor:** Alejandro Fiengo (alefiengo)
**Versión:** 1.3.0
**Última actualización:** Octubre 2025
