# Mini Wallet Transaction API

A production-quality RESTful API for wallet management and transactions, built with **Node.js**, **Express**, **PostgreSQL**, and **Docker**.

## Features

- **JWT Authentication** — Secure registration and login with bcrypt password hashing
- **Wallet Management** — Create wallets, check balance, deposit funds
- **Money Transfers** — Transfer between wallets with atomic transactions and race condition protection
- **Transaction History** — Paginated, filterable, and sortable transaction listing
- **HATEOAS** — Hypermedia links for API discoverability (Richardson Maturity Model Level 3)
- **API Versioning** — URI-based versioning (`/api/v1/...`)
- **Input Validation** — Joi schema validation on all inputs
- **Rate Limiting** — Tiered rate limits for general, auth, and financial endpoints
- **Security Headers** — Helmet for CSP, HSTS, X-Frame-Options
- **Swagger/OpenAPI** — Interactive API documentation at `/api-docs`
- **Docker** — One-command setup with Docker Compose

## Tech Stack

| Layer           | Technology                |
|-----------------|---------------------------|
| Runtime         | Node.js 20                |
| Framework       | Express 5                 |
| Database        | PostgreSQL 16             |
| Query Builder   | Knex.js                   |
| Authentication  | JWT (jsonwebtoken)        |
| Validation      | Joi                       |
| Testing         | Jest + Supertest          |
| Containerization | Docker + Docker Compose  |

---

## Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and Docker Compose, **OR**
- Node.js 20+ and PostgreSQL 16+

### Option 1: Docker (Recommended)

```bash
# Clone the repo
git clone https://github.com/nyunja/wallet-transaction-API.git
cd wallet-transaction-API

# Start everything (app + PostgreSQL)
docker compose up --build

# The API automatically runs migrations and seeds demo data
# API runs on http://localhost:3000
# Swagger docs at http://localhost:3000/api-docs
```

### Option 2: Local Development

```bash
# Clone and install
git clone https://github.com/nyunja/wallet-transaction-API.git
cd wallet-transaction-API
npm install

# Set up environment
cp .env.example .env
# Edit .env with your PostgreSQL credentials (DB_HOST=localhost)

# Create the database
createdb wallet_api

# Run migrations and seed data
npm run db:setup

# Start the server
npm run dev
```

---

## API Endpoints

Base URL: `http://localhost:3000/api/v1`

| Method | Endpoint                      | Description            | Auth Required |
|--------|-------------------------------|------------------------|:---:|
| `GET`  | `/health`                     | Health check           | ❌ |
| `POST` | `/auth/register`              | Register new user      | ❌ |
| `POST` | `/auth/login`                 | Login & get JWT        | ❌ |
| `GET`  | `/wallets/:id`                | Get wallet balance     | ✅ |
| `POST` | `/wallets/:id/deposit`        | Deposit funds          | ✅ |
| `POST` | `/wallets/:id/transfer`       | Transfer to wallet     | ✅ |
| `GET`  | `/transactions`               | List transactions      | ✅ |
| `GET`  | `/transactions/:id`           | Get single transaction | ✅ |

---

## Example Requests

### 1. Register a User

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Johnson",
    "email": "alice@example.com",
    "password": "Passw0rd!"
  }'
```

**Response (201):**
```json
{
  "status": "success",
  "data": {
    "user": { "id": 1, "name": "Alice Johnson", "email": "alice@example.com" },
    "wallet": { "id": 1, "balance": "0.00", "currency": "KES" },
    "_links": { "login": { "href": "/api/v1/auth/login", "method": "POST" } }
  }
}
```

### 2. Login

```bash
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{ "email": "alice@example.com", "password": "Passw0rd!" }'
```

**Response (200):**
```json
{
  "status": "success",
  "data": {
    "user": { "id": 1, "name": "Alice Johnson", "email": "alice@example.com" },
    "wallet": { "id": 1, "balance": "0.00", "currency": "KES" },
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "_links": {
      "wallet": { "href": "/api/v1/wallets/1", "method": "GET" },
      "transactions": { "href": "/api/v1/transactions", "method": "GET" }
    }
  }
}
```

### 3. Deposit Funds

```bash
curl -X POST http://localhost:3000/api/v1/wallets/1/deposit \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -d '{ "amount": 5000, "description": "Salary deposit" }'
```

**Response (200):**
```json
{
  "status": "success",
  "data": {
    "message": "Deposit successful",
    "transaction": {
      "id": 1,
      "type": "deposit",
      "amount": "5000.00",
      "balanceBefore": "0.00",
      "balanceAfter": "5000.00",
      "referenceId": "a1b2c3d4-...",
      "description": "Salary deposit"
    },
    "wallet": { "id": 1, "balance": "5000.00", "currency": "KES" }
  }
}
```

### 4. Transfer Funds

```bash
curl -X POST http://localhost:3000/api/v1/wallets/1/transfer \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>" \
  -d '{
    "recipientWalletId": 2,
    "amount": 1500,
    "description": "Payment for services"
  }'
```

**Response (200):**
```json
{
  "status": "success",
  "data": {
    "message": "Transfer successful",
    "transaction": {
      "id": 2,
      "type": "transfer_out",
      "amount": "1500.00",
      "balanceBefore": "5000.00",
      "balanceAfter": "3500.00"
    },
    "senderWallet": { "id": 1, "balance": "3500.00" },
    "recipientWallet": { "id": 2, "balance": "1500.00" }
  }
}
```

### 5. Get Transaction History

```bash
# Paginated, sorted by newest first, filtered by type
curl "http://localhost:3000/api/v1/transactions?page=1&limit=10&sort=-createdAt&type=deposit" \
  -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
```

---

## Demo Accounts

When using Docker or running seeds, these accounts are pre-created:

| Email             | Password       | Initial Balance |
|-------------------|----------------|-----------------|
| alice@example.com | Password123!   | KES 5,000.00    |
| bob@example.com   | Password123!   | KES 3,000.00    |

---

## Error Responses

All errors follow a consistent format:

```json
{
  "status": "error",
  "statusCode": 422,
  "message": "Insufficient balance",
  "errors": [
    { "field": "amount", "message": "Current balance is 100.00, cannot transfer 500.00" }
  ],
  "timestamp": "2026-03-14T08:12:54.000Z",
  "path": "/api/v1/wallets/1/transfer"
}
```

| Status | Meaning                    |
|--------|----------------------------|
| 400    | Validation error           |
| 401    | Missing/invalid JWT        |
| 403    | Not your wallet            |
| 404    | Resource not found         |
| 409    | Duplicate (e.g., email)    |
| 422    | Business rule violation    |
| 429    | Rate limit exceeded        |

---

## Running Tests

```bash
# Ensure PostgreSQL is running and create a test database
createdb wallet_api_test

# Run all tests
npm test

# Watch mode
npm run test:watch
```

---

## Project Structure

```
src/
├── app.js                  # Express app setup
├── server.js               # Entry point
├── config/                 # Environment & database config
├── routes/                 # Route definitions with Swagger docs
├── controllers/            # Request handlers
├── services/               # Business logic
├── middleware/              # Auth, validation, rate limiting, errors
├── validators/             # Joi validation schemas
├── utils/                  # ApiError, response helpers, HATEOAS
└── db/
    ├── migrations/         # Knex database migrations
    └── seeds/              # Demo data seeds
```

---

## Architecture Decisions

See the full [Architecture Decisions Document](./ARCHITECTURE.md) for detailed rationale on every technical choice including HTTP methods, resource design, status codes, error handling, validation, versioning, pagination, HATEOAS, and security.

---

## License

ISC
