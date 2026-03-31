# Rhine Digital — Institutional Custody Platform Demo

A client-side demo app simulating a regional EMEA bank integrating Kaleido's HD Wallet service for enterprise digital asset custody.

## Quick Start

```bash
# 1. Fill in your credentials
nano .env

# 2. Run (zero dependencies)
node server.js

# 3. Open
open http://localhost:3000
```

## Configuration Layers

Config flows through three layers — each overrides the previous:

```
.env file  →  localStorage (Save Config button)  →  UI form edits
```

| Priority | Source | When it applies |
|----------|--------|----------------|
| 1 (base) | `.env` file | Server reads on startup, served via `GET /config` |
| 2 | localStorage | Saved when you click "Save Config" in the sidebar |
| 3 (wins) | UI form fields | Any manual edit in the browser overrides everything |

## .env Variables

```bash
WALLET_URL=         # HD Wallet service URL
NODE_URL=           # Blockchain node RPC endpoint
APP_ID=             # App credential username
APP_PASSWORD=       # App credential password
RECIPIENT_ADDR=     # Target address for demo transfers
CHAIN_ID=           # Kaleido environment chain ID
PORT=3000           # Server port
```

## Where to Find Credentials

| Variable | Kaleido Console Location |
|----------|--------------------------|
| `WALLET_URL` | Services → HD Wallet → URLs → HTTP |
| `NODE_URL` | Nodes → your node → URLs → HTTP |
| `APP_ID` | Security → App Credentials |
| `APP_PASSWORD` | Security → App Credentials |
| `CHAIN_ID` | Environment → Details |

## Demo Flow

Five-step custody workflow matching the Postman collection:

1. **Create HD Wallet** — `POST /api/v1/wallets`
2. **Derive Account** — `POST /api/v1/wallets/{id}/accounts`
3. **Sign Transaction** — `POST /api/v1/wallets/{id}/accounts/0/sign`
4. **Key Export Blocked** — `GET .../export` → HTTP 401
5. **Broadcast** — `eth_sendRawTransaction` via Node RPC

## Architecture

```
Browser (Rhine UI) → Node.js proxy (server.js) → Kaleido APIs
```

The zero-dependency Node.js server proxies all API calls to avoid CORS restrictions.
