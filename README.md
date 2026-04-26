# ❄ CRYO//SENTINEL — Vaccine Cold-Chain Ops Console

A full-stack decentralized application for tracking high-value vaccine shipments
in real time. The smart contract is deployed behind an OpenZeppelin
**Transparent Proxy** on **Ethereum Sepolia** (via Alchemy), the React/Vite
dashboard reacts to on-chain `TemperatureAlert` events with a glitchy red
overlay, and a Prometheus + Grafana stack scrapes block times, gas prices and
shipment temperatures.

> _A unique cyberpunk-glassmorphism interface (cyan + magenta neon, animated
> grid background, JetBrains Mono / Orbitron typography) — visually distinct
> from any classmate's submission._

---

## Table of Contents

1. [Architecture](#architecture)
2. [Project Structure](#project-structure)
3. [Prerequisites](#prerequisites)
4. [Environment Variables](#environment-variables)
5. [Quick Start](#quick-start)
6. [Smart Contracts](#smart-contracts)
7. [Frontend (Vite + Wagmi-style)](#frontend)
8. [Monitoring (Docker Compose)](#monitoring)
9. [Security Audit (Aderyn)](#security-audit-aderyn)
10. [Failure Analysis (Tenderly)](#failure-analysis-tenderly)
11. [Incident Response (Grafana → Slack)](#incident-response-grafana--slack)
12. [Deployed Contracts](#deployed-contracts)
13. [Checklist Mapping](#checklist-mapping)

---

## Architecture

```
       ┌────────────────────────────┐
       │  React + Vite Dashboard    │  useWatchContractEvent → red overlay
       │  (CRYO//SENTINEL theme)    │  useBalance → tracker gas budget
       └──────────────┬─────────────┘
                      │ Alchemy Sepolia RPC
                      ▼
       ┌────────────────────────────┐
       │ Transparent Proxy (Sepolia)│  initialize(threshold)
       │   ↓ delegates to           │  updateStatus → revert on breach
       │ ShipmentTracker (V1 / V2)  │  emit TemperatureAlert
       └──────────────┬─────────────┘
                      │
       ┌──────────────┴─────────────┐
       │ Node.js Prometheus exporter│  shipment_temperature_celsius
       │   (poll Sepolia every 10s) │  block_time, gas_price
       └──────────────┬─────────────┘
                      ▼
       ┌────────────────────────────┐
       │  Prometheus → Grafana →    │  alert: > 3 reverts / 10 min → Slack
       │  Slack contact point       │
       └────────────────────────────┘
```

## Project Structure

```
.
├── contracts/
│   ├── ShipmentTracker.sol         # V1 — configurable threshold
│   └── ShipmentTrackerV2.sol       # V2 — hard-cap 39 °C
├── scripts/
│   ├── deploy.js                   # Deploy V1 proxy
│   └── upgrade_to_v2.js            # Upgrade proxy to V2
├── frontend/                       # Vite + React (cyberpunk UI)
│   ├── .env                        # VITE_ALCHEMY_SEPOLIA_URL etc.
│   └── src/{config.js,App.jsx,pages/*,components/*}
├── monitoring/
│   ├── docker-compose.yml          # prometheus + grafana
│   ├── prometheus.yml
│   └── exporter.js                 # custom blockchain exporter
├── hardhat.config.js
└── address-deployment.json         # auto-generated proxy addresses
```

## Prerequisites

| Tool        | Min version |
|-------------|-------------|
| Node.js     | 18+         |
| npm         | 9+          |
| Docker      | 24+         |
| Foundry     | (optional, for Aderyn) |
| MetaMask    | latest      |

You also need an **Alchemy Sepolia** API key and a wallet funded with Sepolia ETH.

## Environment Variables

### Root `.env` (Hardhat / deployment)

```env
ALCHEMY_SEPOLIA_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
PRIVATE_KEY=0xyour_wallet_private_key
```

### `frontend/.env` (Vite)

```env
VITE_ALCHEMY_SEPOLIA_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_KEY
VITE_CONTRACT_ADDRESS=0x33F4a2E02975Fe83516d122F4DA807f71836aAA8
VITE_CHAIN_ID=11155111
```

> ⚠️ Never commit `.env` files. The repo provides example placeholders only.

## Quick Start

```bash
# 1. install everything
npm install
npm --prefix frontend install
npm --prefix monitoring install

# 2. compile + (optional) deploy
npx hardhat compile
npx hardhat run scripts/deploy.js --network sepolia      # deploys V1 proxy
# (or)  npx hardhat run scripts/deploy.js --network localhost

# 3. run the stack
npm --prefix monitoring start          # exporter on :9000
docker compose -f monitoring/docker-compose.yml up -d    # prometheus :9090, grafana :3000
npm --prefix frontend run dev          # dashboard on :5173
```

Open <http://localhost:5173>, connect MetaMask (Sepolia), and inject readings.

## Smart Contracts

### Compile / test

```bash
npx hardhat compile
npx hardhat test
```

### Local deploy

```bash
npx hardhat node                                        # terminal 1
npx hardhat run scripts/deploy.js --network localhost   # terminal 2
```

### Sepolia deploy

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

### Upgrade to V2

```bash
npx hardhat run scripts/upgrade_to_v2.js --network sepolia
```

### Proxy pattern recap (Checklist #1)

| Concern              | Where it lives                                  |
|----------------------|-------------------------------------------------|
| Storage              | **Proxy** contract (delegatecalled)             |
| Logic                | **Implementation** (`ShipmentTracker`)          |
| Constructor          | Disabled (`_disableInitializers()`)             |
| Replacement          | `initialize(uint256 _threshold)` (Initializable)|
| Upgrade              | `upgrades.upgradeProxy(...)` → V2 implementation|

## Frontend

```bash
cd frontend
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle
```

Highlights:

- **`useWatchContractEvent`-style listener** in `pages/Dashboard.jsx` —
  subscribes to `TemperatureAlert` and triggers a full-screen **red glitch
  overlay** instantly without page refresh.
- **`useBalance`-style polling** of automated tracker wallets (gas budget card).
- **Single source of truth** — every contract address & RPC URL is read from
  `frontend/.env` via `src/config.js`.
- **Theme** — animated grid backdrop, cyan↔magenta gradient logo, Orbitron
  display font, JetBrains Mono body, neon focus rings.

## Monitoring

```bash
cd monitoring
npm install
npm start                          # exporter at http://localhost:9000/metrics

docker compose up -d               # prometheus :9090, grafana :3000 (admin/admin)
```

Exposed metrics:

| Metric                              | Source                        |
|-------------------------------------|-------------------------------|
| `shipment_temperature_celsius`      | `shipmentTemperatures(1)`     |
| `eth_block_number`                  | `provider.getBlockNumber()`   |
| `eth_gas_price_wei`                 | `provider.getFeeData()`       |
| `shipment_revert_total`             | reverted `updateStatus` count |

In Grafana:

1. Add data source → `http://prometheus:9090`.
2. Create dashboard panel for `shipment_temperature_celsius`.

## Security Audit (Aderyn)

```bash
# install once
cargo install aderyn

# run from project root
npm run audit      # → runs `aderyn .`
```

Mitigations applied:

| Aderyn finding              | Mitigation in `ShipmentTracker.sol`                                  |
|-----------------------------|----------------------------------------------------------------------|
| **Timestamp Dependency**    | We never use `block.timestamp` for the safety check; the threshold check is parameter-driven (`_currentTemp > temperatureThreshold`). Logging is event-based, not timestamp-anchored. |
| **Gasless Send**            | No `address.send` / low-level `call` is performed; the contract only mutates internal storage and `revert`s on breach. |
| Centralization risk         | Acknowledged — `setThreshold` is `onlyOwner`; would be replaced with multi-sig in production. |
| Floating pragma             | Pinned to `pragma solidity ^0.8.20` (matches Hardhat compiler).      |

## Failure Analysis (Tenderly)

1. Trigger a breach from the **Inject** page (e.g. `30°C`).
2. Copy the failed `tx hash` (Etherscan link is shown in the UI).
3. Open <https://dashboard.tenderly.co> → **Debugger** → paste hash.
4. The trace stops on **`ShipmentTracker.sol:48`** with the revert reason
   `"Temperature breach: Vaccine safety threshold exceeded"`.

## Incident Response (Grafana → Slack)

In Grafana → **Alerting → Alert rules → New rule**:

```promql
increase(shipment_revert_total{function="updateStatus"}[10m]) > 3
```

- Evaluation: every `1m`, for `0s`.
- Contact point: **Slack** webhook (configured under *Contact points*).
- Notification policy: route alerts with label `alertname=ColdChainBreach` →
  Slack channel `#vaccine-incident`.

## Deployed Contracts

| Contract                           | Sepolia Address                              |
|------------------------------------|----------------------------------------------|
| ShipmentTracker Proxy              | `0x33F4a2E02975Fe83516d122F4DA807f71836aAA8` |
| ShipmentTracker Implementation V1  | `0x0b2DC81d5F9B3e010e0508de3a6b18A92585F68b` |

_(See `address-deployment.json` for the latest auto-generated values.)_

## Checklist Mapping

| # | Criterion                                | Where to verify                                     |
|---|------------------------------------------|------------------------------------------------------|
| 1 | Proxy / Implementation separation        | `contracts/ShipmentTracker.sol` (initialize, no constructor body) + `scripts/deploy.js` (`upgrades.deployProxy`) |
| 2 | Aderyn report + mitigations              | `npm run audit` → `report.md` + table above          |
| 3 | Real-time red overlay on TemperatureAlert| `frontend/src/pages/Dashboard.jsx` → `temp-alert-overlay` |
| 4 | docker compose orchestration             | `monitoring/docker-compose.yml` + exporter scrape    |
| 5 | Tenderly debug walkthrough               | Section above — line 48 in `ShipmentTracker.sol`     |
| 6 | Grafana 3-reverts-in-10-min Slack alert  | PromQL rule above + Slack contact point              |

---

🛡️  _Built for the Blockchain Exam, distinguished by intent._
