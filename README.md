# DevTrivia - Developer Trivia & Coding Quiz Game

> A gamified developer trivia platform with solo quizzes, 1v1 real-time multiplayer battles, daily challenges, ELO-based matchmaking, and leaderboards.

## Overview

DevTrivia is a full-stack quiz application designed for developers to test and sharpen their knowledge across 12 programming topics. Players start as guests with a nickname, compete in solo quizzes or real-time 1v1 multiplayer battles, maintain daily challenge streaks, climb the ELO ladder, and compete on global, weekly, and per-topic leaderboards. The game ships with 600 hand-crafted multiple-choice questions covering Java, Spring, Angular, TypeScript, JavaScript, SQL, Git, Docker, Linux, Python, React, and Algorithms.

## Features

- **Solo Quiz** - Pick a topic, difficulty (Easy/Medium/Hard), and question count (5/10/15/20), then answer timed multiple-choice questions with instant feedback and explanations
- **1v1 Multiplayer** - Real-time head-to-head battles over STOMP WebSocket with synchronized questions, live score updates, and round-by-round results
- **Daily Challenge** - A rotating daily quiz with streak tracking; one attempt per day, topic cycles automatically
- **ELO Matchmaking** - Skill-based matchmaking using Redis sorted sets with expanding ELO windows (100-500 range)
- **Leaderboards** - Global, weekly, and per-topic leaderboards backed by Redis sorted sets with PostgreSQL fallback
- **Scoring System** - Base points by difficulty (100/200/300) + time bonus (up to +50) + streak bonus (+10 per consecutive correct, max +50)
- **Guest Sessions** - No registration required; play immediately with a nickname and session token
- **12 Topics, 600 Questions** - Seeded via Flyway migrations with explanations for every answer

## Tech Stack

| Layer         | Technology                                    |
|---------------|-----------------------------------------------|
| Frontend      | Angular 18 (standalone components, signals)   |
| Backend       | Spring Boot 3.3.5, Java 17                    |
| Database      | PostgreSQL 16                                 |
| Cache/State   | Redis 7                                       |
| WebSocket     | STOMP over SockJS (`@stomp/stompjs`)          |
| Migrations    | Flyway                                        |
| Build         | Maven (backend), Angular CLI (frontend)       |
| Containerization | Docker, Docker Compose                     |
| Reverse Proxy | Nginx (production)                            |

## Prerequisites

- **Docker & Docker Compose** (recommended) — runs everything with a single command
- **For local development:**
  - Java 17+ (JDK)
  - Maven 3.9+
  - Node.js 20+
  - PostgreSQL 16
  - Redis 7

## Getting Started

### Docker Compose (Recommended)

```bash
git clone <repo-url>
cd TriviaCodingQuizGame
docker-compose up --build
```

This starts four services:

| Service    | Port  | Description                    |
|------------|-------|--------------------------------|
| `frontend` | 4200  | Angular app served via Nginx   |
| `backend`  | 8080  | Spring Boot API + WebSocket    |
| `postgres` | 5432  | PostgreSQL database            |
| `redis`    | 6379  | Redis cache and state store    |

Open [http://localhost:4200](http://localhost:4200) in your browser.

### Local Development

**1. Start PostgreSQL and Redis:**

```bash
# Using Docker for just the databases
docker run -d --name tqg-postgres -p 5432:5432 \
  -e POSTGRES_DB=triviaquiz -e POSTGRES_USER=triviaquiz -e POSTGRES_PASSWORD=triviaquiz \
  postgres:16-alpine

docker run -d --name tqg-redis -p 6379:6379 redis:7-alpine
```

**2. Start the backend:**

```bash
cd backend
mvn spring-boot:run
```

The backend starts on `http://localhost:8080`. Flyway automatically creates all tables and seeds 12 topics + 600 questions on first run.

**3. Start the frontend:**

```bash
cd frontend
npm install
npm start
```

The Angular dev server starts on `http://localhost:4200` with a proxy to the backend at `localhost:8080` (configured in `proxy.conf.json`).

### Configuration

The backend uses Spring profiles. The default profile connects to `localhost`; the `docker` profile connects to container hostnames.

| Property                    | Default (dev)                                | Docker profile                               |
|-----------------------------|----------------------------------------------|----------------------------------------------|
| `spring.datasource.url`    | `jdbc:postgresql://localhost:5432/triviaquiz` | `jdbc:postgresql://postgres:5432/triviaquiz` |
| `spring.data.redis.host`   | `localhost`                                  | `redis`                                      |
| `spring.data.redis.port`   | `6379`                                       | `6379`                                       |
| `server.port`              | `8080`                                       | `8080`                                       |

## Project Structure

```
TriviaCodingQuizGame/
├── docker-compose.yml              # 4-service orchestration
├── Dockerfile.backend              # Multi-stage Maven build → JRE 17 Alpine
├── Dockerfile.frontend             # Multi-stage Node build → Nginx Alpine
├── nginx.conf                      # SPA fallback + API/WS reverse proxy
│
├── backend/
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/triviaquiz/
│       │   ├── TriviaQuizApplication.java
│       │   ├── config/             # CORS, Redis, WebSocket configuration
│       │   ├── controller/         # REST endpoints (7 controllers)
│       │   ├── websocket/          # STOMP handlers (matchmaking, game room)
│       │   ├── service/            # Business logic (9 services)
│       │   ├── model/
│       │   │   ├── entity/         # JPA entities (11 tables)
│       │   │   ├── dto/            # Request/response records
│       │   │   └── enums/          # DifficultyLevel, GameMode, GameStatus, BoardScope
│       │   ├── repository/         # Spring Data JPA repositories
│       │   └── scheduler/          # Daily challenge scheduler (midnight cron)
│       └── resources/
│           ├── application.yml     # Dev + Docker Spring profiles
│           └── db/migration/
│               ├── V1__initial_schema.sql    # 11 tables, indexes, enums
│               ├── V2__seed_topics.sql       # 12 developer topics
│               └── V3__seed_questions.sql    # 600 MCQ questions
│
└── frontend/
    ├── package.json
    ├── proxy.conf.json              # Dev proxy: /api, /ws → localhost:8080
    └── src/app/
        ├── app.routes.ts            # 8 lazy-loaded routes
        ├── app.component.ts         # Shell with nav bar
        ├── core/
        │   ├── services/            # SessionService, ApiService, WebSocketService
        │   └── interceptors/        # Session token HTTP interceptor
        └── features/
            ├── home/                # Topic picker, mode cards, quiz config
            ├── solo-quiz/           # Quiz gameplay + results screen
            ├── daily-challenge/     # Daily challenge flow with streaks
            ├── multiplayer/         # Lobby (matchmaking) + Game room (1v1)
            ├── leaderboard/         # Global/Weekly/Topic tabs with pagination
            └── profile/             # Player stats, ELO, win rate
```

## API Reference

All endpoints (except session creation) require the `X-Session-Token` header.

### Session

| Method   | Path               | Description                |
|----------|--------------------|----------------------------|
| `POST`   | `/api/v1/sessions` | Create guest session       |
| `DELETE` | `/api/v1/sessions` | End session                |

### Categories

| Method | Path                 | Description         |
|--------|----------------------|---------------------|
| `GET`  | `/api/v1/categories` | List all 12 topics  |

### Solo Quiz

| Method | Path                                     | Description                   |
|--------|------------------------------------------|-------------------------------|
| `POST` | `/api/v1/quiz-sessions`                  | Start a solo quiz             |
| `GET`  | `/api/v1/quiz-sessions/{id}/questions/current` | Get current question   |
| `POST` | `/api/v1/quiz-sessions/{id}/answers`     | Submit answer                 |
| `GET`  | `/api/v1/quiz-sessions/{id}/results`     | Get final results             |

### Daily Challenge

| Method | Path                             | Description               |
|--------|----------------------------------|---------------------------|
| `GET`  | `/api/v1/daily-challenge`        | Get today's challenge info |
| `POST` | `/api/v1/daily-challenge/start`  | Start today's challenge   |
| `POST` | `/api/v1/daily-challenge/answers`| Submit answer             |
| `GET`  | `/api/v1/daily-challenge/results`| Get challenge results     |

### Leaderboard

| Method | Path                    | Query Params                          | Description         |
|--------|-------------------------|---------------------------------------|---------------------|
| `GET`  | `/api/v1/leaderboards`  | `scope`, `topicSlug`, `page`, `size`  | Paginated leaderboard |
| `GET`  | `/api/v1/leaderboards/me` | —                                   | Your rank info      |

### Profile

| Method | Path              | Description          |
|--------|-------------------|----------------------|
| `GET`  | `/api/v1/profile` | Guest stats and ELO  |

### WebSocket (STOMP over SockJS)

Connect to `/ws` with `X-Session-Token` header.

| Direction | Destination                      | Description                     |
|-----------|----------------------------------|---------------------------------|
| Send      | `/app/matchmaking/join`          | Join matchmaking queue          |
| Send      | `/app/matchmaking/cancel`        | Leave matchmaking queue         |
| Receive   | `/user/{token}/queue/matchmaking`| Match status (QUEUED/MATCHED/TIMEOUT) |
| Send      | `/app/game/{roomId}/ready`       | Signal ready in game room       |
| Send      | `/app/game/{roomId}/answer`      | Submit answer during game       |
| Receive   | `/topic/game/{roomId}`           | Game events (QUESTION/ROUND_RESULT/GAME_OVER) |

## Database Schema

11 PostgreSQL tables managed by Flyway:

- `topics` — 12 quiz categories
- `questions` — 600 MCQs with explanations
- `question_import_batches` — import audit trail
- `guest_profiles` — UUID identity, ELO rating, stats
- `game_sessions` — solo and multiplayer game records
- `game_participants` — player-to-session mapping with scores
- `game_answers` — every answer event with timing
- `daily_challenges` — one per calendar date
- `daily_challenge_questions` — ordered questions per challenge
- `daily_challenge_completions` — one attempt per guest per day
- `leaderboard_entries` — durable scores by scope (Global/Weekly/Topic)

## Redis Data Structures

| Key Pattern                     | Type       | TTL    | Purpose                        |
|---------------------------------|------------|--------|--------------------------------|
| `tqg:session:{token}`          | Hash       | 1h     | Guest session state            |
| `tqg:matchmaking:queue`        | Sorted Set | —      | ELO-scored matchmaking queue   |
| `tqg:matchmaking:entry:{id}`   | String     | 30s    | Abandonment sentinel           |
| `tqg:game:{id}`                | Hash       | 15min  | Live game room state           |
| `tqg:game:{id}:questions`      | List       | 15min  | Question IDs for active game   |
| `tqg:lb:global`                | Sorted Set | —      | All-time leaderboard           |
| `tqg:lb:weekly:{YYYY}:{WW}`   | Sorted Set | 8 days | Weekly leaderboard             |
| `tqg:lb:topic:{slug}`         | Sorted Set | —      | Per-topic leaderboard          |

## Testing

```bash
# Backend unit tests
cd backend
mvn test

# Frontend unit tests
cd frontend
npm test
```

## Verification

After starting all services:

```bash
# Check the API is running and topics are seeded
curl http://localhost:8080/api/v1/categories

# Create a guest session
curl -X POST http://localhost:8080/api/v1/sessions \
  -H "Content-Type: application/json" \
  -d '{"nickname": "TestPlayer"}'

# Open the app
open http://localhost:4200
```

## License

This project is for educational and personal use.
