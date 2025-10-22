# Proyecto Integrador - Docker & Kubernetes

Aplicación full-stack progresiva que evoluciona clase a clase, desde una API REST simple hasta un sistema completo con microservicios, base de datos, cache, frontend y despliegue en Kubernetes con observabilidad.

**Autor:** Alejandro Fiengo (alefiengo)
**Curso:** Docker & Kubernetes - Contenedores y Orquestación en la Práctica

---

## Evolución del Proyecto

| Versión | Stack | Descripción |
|---------|-------|-------------|
| **v1.0** | Spring Boot (in-memory) | REST API básica sin base de datos |
| **v1.1** | + PostgreSQL | Persistencia con Spring Data JPA |
| **v1.2** | + Redis + Angular + Kong | Cache, frontend y API Gateway |
| **v1.3** | + Seguridad (Trivy) | Optimización y escaneo de imágenes |
| **v2.0** | Migración a Kubernetes | Deployments y Services |
| **v2.1** | + ConfigMaps + Secrets + Ingress | Configuración externa y TLS |
| **v2.2** | + HPA + Prometheus + Grafana | Autoscaling y observabilidad |

---

## Cómo Usar Este Proyecto

Este proyecto evoluciona progresivamente. Para trabajar con una versión específica:

```bash
# Clonar el repositorio
git clone https://github.com/alefiengo/proyecto-integrador-docker-k8s.git
cd proyecto-integrador-docker-k8s

# Ver tags disponibles
git tag

# Hacer checkout a la versión deseada
git checkout v1.0-clase2   # Versión 1.0 - API básica
git checkout v1.1-clase3   # Versión 1.1 - Con PostgreSQL
```

### Versiones Disponibles

| Tag | Versión | Descripción |
|-----|---------|-------------|
| `v1.0-clase2` | 1.0.0 | Spring Boot REST API (in-memory) |
| `v1.1-clase3` | 1.1.0 | + PostgreSQL + Docker Compose |
| `v1.2-clase4` | 1.2.0 | + Redis + Angular + Kong Gateway |
| `v1.3-clase5` | 1.3.0 | + Seguridad y optimización (Trivy) |

**Nota:** Este proyecto evoluciona progresivamente. Nuevas versiones se publicarán conforme se agreguen funcionalidades.

---

## Estado Actual: v1.3

### Stack Tecnológico

- **Framework:** Spring Boot 3.5.6
- **Java:** 17
- **Build:** Maven 3.9.6
- **Base de datos:** PostgreSQL 15
- **Cache:** Redis 7
- **Frontend:** Angular 17
- **API Gateway:** Kong 3.4
- **Dependencies:**
  - spring-boot-starter-web
  - spring-boot-starter-data-jpa
  - spring-boot-starter-data-redis
  - spring-boot-starter-cache
  - spring-boot-starter-actuator
  - postgresql (driver)

### Endpoints Disponibles

#### API Endpoints

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/` | Página de bienvenida |
| GET | `/api/greeting` | Mensaje de saludo con timestamp |
| GET | `/api/info` | Información de la aplicación (versión, uptime, etc.) |
| GET | `/api/users` | Listar todos los usuarios (con cache) |
| GET | `/api/users/{id}` | Obtener usuario por ID (con cache) |
| POST | `/api/users` | Crear nuevo usuario (invalida cache) |
| PUT | `/api/users/{id}` | Actualizar usuario (invalida cache) |
| DELETE | `/api/users/{id}` | Eliminar usuario (invalida cache) |

#### Actuator Endpoints

| Método | Endpoint | Descripción |
|--------|----------|-------------|
| GET | `/actuator/health` | Health check de la aplicación |
| GET | `/actuator/info` | Metadata de la aplicación |

---

## Inicio Rápido

### 1. Levantar Stack Completo

```bash
# Construir y levantar todos los servicios
docker compose up -d --build

# Ver logs
docker compose logs -f

# Ver estado de servicios
docker compose ps
```

### 2. Configurar Kong Gateway (REQUERIDO en primer inicio)

```bash
# Crear Service
curl -X POST http://localhost:8001/services \
  --data name=springboot-api \
  --data url=http://app:8080

# Crear Route
curl -X POST http://localhost:8001/services/springboot-api/routes \
  --data "paths[]=/api" \
  --data "name=api-route" \
  --data "strip_path=false"

# Habilitar CORS
curl -X POST http://localhost:8001/services/springboot-api/plugins \
  --data "name=cors" \
  --data "config.origins=http://localhost:4200" \
  --data "config.methods[]=GET" \
  --data "config.methods[]=POST" \
  --data "config.methods[]=PUT" \
  --data "config.methods[]=DELETE" \
  --data "config.methods[]=OPTIONS" \
  --data "config.headers[]=Accept" \
  --data "config.headers[]=Content-Type" \
  --data "config.credentials=true"
```

### 3. Acceder a la Aplicación

- **Frontend Angular**: http://localhost:4200
- **Kong API Gateway**: http://localhost:8000/api/users
- **Kong Admin API**: http://localhost:8001
- **Kong Manager OSS**: http://localhost:8002
- **Spring Boot directo**: http://localhost:8080/api/users

---

## Uso de la Aplicación

### Probar API via Kong Gateway

```bash
# Crear usuario (via Kong)
curl -X POST http://localhost:8000/api/users \
  -H "Content-Type: application/json" \
  -d '{"nombre": "Juan Pérez", "email": "juan@example.com"}'

# Listar usuarios (primera vez: Cache MISS)
curl http://localhost:8000/api/users

# Listar usuarios (segunda vez: Cache HIT - sin consulta a DB)
curl http://localhost:8000/api/users

# Obtener usuario por ID
curl http://localhost:8000/api/users/1

# Actualizar usuario (invalida cache)
curl -X PUT http://localhost:8000/api/users/1 \
  -H "Content-Type: application/json" \
  -d '{"nombre": "Juan Pérez Updated", "email": "juan.updated@example.com"}'

# Eliminar usuario (invalida cache)
curl -X DELETE http://localhost:8000/api/users/1
```

### Conectarse a PostgreSQL

```bash
# Desde el host
docker compose exec db psql -U curso -d apidb

# Dentro de psql
\dt                           # Listar tablas
SELECT * FROM users;          # Ver usuarios
\q                            # Salir
```

### Verificar Cache en Logs

```bash
# Ver logs del backend para confirmar cache
docker compose logs -f app | grep Cache

# Salida esperada:
# Cache MISS: Consultando base de datos (primera vez)
# (sin logs en segunda consulta = Cache HIT)
# Cache EVICT: Invalidando cache (al crear/actualizar/eliminar)
```

### Limpieza

```bash
# Detener servicios (mantiene volúmenes)
docker compose down

# Detener y eliminar volúmenes (CUIDADO: elimina datos)
docker compose down -v
```

---

## Arquitectura v1.2

```
Cliente (navegador)
    |
    v
Angular Frontend :4200
    |
    v
Kong Gateway :8000
    |
    +-- /api/users → Spring Boot :8080
                          |
                          +-- Cache: Redis :6379
                          |
                          +-- DB: PostgreSQL :5432
```

### Servicios en Docker Compose

| Servicio | Puerto | Descripción |
|----------|--------|-------------|
| **app** | 8080 | Spring Boot REST API |
| **db** | 5432 | PostgreSQL database |
| **redis** | 6379 | Redis cache |
| **frontend** | 4200 | Angular frontend (nginx) |
| **kong** | 8000, 8001, 8002 | Kong API Gateway |
| **kong-db** | - | PostgreSQL para Kong |

### Cache con Redis

La aplicación implementa cache-aside pattern con Spring Cache:

- **GET /api/users**: Lista cacheada por 60 segundos
- **GET /api/users/{id}**: Usuario individual cacheado
- **POST/PUT/DELETE**: Invalidan cache automáticamente

Verificar cache en logs:
```bash
docker compose logs -f app | grep Cache
# Cache MISS: Consultando base de datos
# Cache HIT: Sin consulta a DB
# Cache EVICT: Invalidando cache
```

### Kong API Gateway

- **Puerto 8000**: Proxy público (usado por frontend y clientes)
- **Puerto 8001**: Admin API (configuración)
- **Puerto 8002**: Kong Manager OSS (interfaz web)

**Nota:** La configuración inicial de Kong (service, route, CORS) es **requerida** en el primer inicio. Ver sección "Inicio Rápido" arriba.

### Frontend Angular

Interfaz web completa con CRUD de usuarios:

- **URL**: http://localhost:4200
- **Features**:
  - Listado de usuarios
  - Crear nuevo usuario
  - Eliminar usuario
  - Mensajes de error/éxito
  - Diagrama de arquitectura

**Nota**: El frontend consume la API a través de Kong (:8000), no directamente desde Spring Boot (:8080).

---

## Mejoras de Seguridad (v1.3)

La versión 1.3 incluye optimizaciones de seguridad y reducción de imagen:

- **Escaneo con Trivy**: Detección de vulnerabilidades en imágenes
- **Labels de metadata**: Trazabilidad y auditoría
- **Optimización JVM**: Uso eficiente de recursos en containers
- **Documentación**: Ver [SECURITY.md](SECURITY.md) para detalles completos

---

## Documentación Técnica

- **[ARCHITECTURE.md](ARCHITECTURE.md)**: Diagramas de arquitectura, flujos de datos y decisiones de diseño
- **[SECURITY.md](SECURITY.md)**: Buenas prácticas de seguridad y escaneo con Trivy

---

## Próximas Funcionalidades

En futuras versiones se agregarán:
- Migración a Kubernetes (v2.0)
- ConfigMaps y Secrets (v2.1)
- Autoscaling y observabilidad (v2.2)

---

## Recursos

- [Spring Boot Documentation](https://docs.spring.io/spring-boot/docs/current/reference/html/)
- [Spring Boot Actuator](https://docs.spring.io/spring-boot/docs/current/reference/html/actuator.html)
- [Docker Multi-Stage Builds](https://docs.docker.com/build/building/multi-stage/)
- [Maven Docker Official Image](https://hub.docker.com/_/maven)
# proyecto-integrador-docker-k8s-main
