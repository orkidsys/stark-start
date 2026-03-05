# furtim — Starknet-Based QR Treasure Protocol

## Implementation Plan

> **furtim** (Latin: *secretly, stealthily*) — A location-based treasure hunt protocol built on Starknet where users discover hidden QR-based treasure spots on a world map, scan them to unlock random STRK rewards from community-funded pools, with fair on-chain randomness.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Tech Stack](#2-tech-stack)
3. [Phase 1 — Project Setup & Starkzap SDK](#phase-1--project-setup--starkzap-sdk-integration)
4. [Phase 2 — Smart Contracts (Cairo)](#phase-2--smart-contracts-cairo)
5. [Phase 3 — Wallet & Gasless Onboarding](#phase-3--wallet--gasless-onboarding-via-starkzap)
6. [Phase 4 — QR System & Location Engine](#phase-4--qr-system--location-engine)
7. [Phase 5 — Reward Claiming Flow](#phase-5--reward-claiming-flow)
8. [Phase 6 — Pool Creator Dashboard](#phase-6--pool-creator-dashboard)
9. [Phase 7 — Backend Services](#phase-7--backend-services)
10. [Phase 8 — Security & Anti-Cheat](#phase-8--security--anti-cheat)
11. [Phase 9 — Testing Strategy](#phase-9--testing-strategy)
12. [Phase 10 — Deployment & Launch](#phase-10--deployment--launch)
13. [Timeline & Milestones](#timeline--milestones)
14. [Appendix — Funding & Resources](#appendix--funding--resources)

---

## 1. Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                      furtim Client Apps                          │
│                                                                  │
│   ┌──────────────┐   ┌──────────────┐   ┌──────────────────┐   │
│   │  Mobile App   │   │   Web App    │   │  Creator Portal  │   │
│   │  (Expo/RN)    │   │ (React+Vite) │   │  (React+Vite)    │   │
│   │              │   │              │   │                  │   │
│   │ • QR Scanner │   │ • World Map  │   │ • Pool Mgmt      │   │
│   │ • GPS Track  │   │ • Leaderboard│   │ • QR Generation   │   │
│   │ • Claim UI   │   │ • Profile    │   │ • Analytics       │   │
│   └──────┬───────┘   └──────┬───────┘   └────────┬─────────┘   │
│          │                  │                     │              │
│          └──────────────────┼─────────────────────┘              │
│                             │                                    │
│                    ┌────────▼────────┐                           │
│                    │   Starkzap SDK  │                           │
│                    │                 │                           │
│                    │ • Wallet Auth   │                           │
│                    │ • Paymaster     │                           │
│                    │ • Token Ops     │                           │
│                    └────────┬────────┘                           │
└─────────────────────────────┼────────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              │               │               │
     ┌────────▼───────┐ ┌────▼─────┐ ┌───────▼────────┐
     │  furtim Backend │ │ Starknet │ │  Cartridge /   │
     │   (Node.js)     │ │ Network  │ │  AVNU Paymaster│
     │                 │ │          │ │                │
     │ • QR Registry   │ │ Pool     │ │ Gasless Txs    │
     │ • GPS Verify    │ │ Contract │ │ Session Keys   │
     │ • Rate Limit    │ │          │ │                │
     │ • Analytics     │ │ Reward   │ └────────────────┘
     └─────────────────┘ │ Contract │
                         │          │
                         │ Pragma   │
                         │ VRF      │
                         └──────────┘
```

---

## 2. Tech Stack

| Layer              | Technology                                       | Purpose                                      |
|--------------------|--------------------------------------------------|----------------------------------------------|
| **SDK**            | `starkzap` (TypeScript)                          | Wallet, paymaster, token ops, DeFi           |
| **Blockchain**     | Starknet (Sepolia → Mainnet)                     | Smart contract execution, settlement         |
| **Smart Contracts**| Cairo 1.0+                                       | Pool logic, reward distribution, randomness  |
| **Randomness**     | Pragma VRF / Pedersen hash                       | Fair on-chain reward selection               |
| **Frontend (Web)** | React + Vite + TypeScript                        | Web dashboard, map, leaderboard              |
| **Frontend (Mobile)** | React Native + Expo                           | QR scanner, GPS, mobile treasure hunting     |
| **Backend**        | Node.js + Express + TypeScript                   | QR registry, GPS validation, API             |
| **Database**       | PostgreSQL + Redis                               | Pool metadata, QR state, rate limiting       |
| **Maps**           | Leaflet / Mapbox GL                              | World map with treasure markers              |
| **QR**             | `qrcode` (generation) + `html5-qrcode` (scan)   | QR creation and scanning                     |
| **Auth**           | Privy / Cartridge Controller (via Starkzap)      | Social login, no seed phrases                |
| **Paymaster**      | AVNU / Cartridge (via Starkzap)                  | Gasless transactions for players             |

---

## Phase 1 — Project Setup & Starkzap SDK Integration

### 1.1 Project Initialization

```bash
# Root monorepo
mkdir furtim && cd furtim
npm init -y

# Frontend (Web)
npm create vite@latest apps/web -- --template react-ts
cd apps/web
npm install starkzap starknet
npm install leaflet react-leaflet @types/leaflet
npm install html5-qrcode
npm install react-router-dom zustand axios
cd ../..

# Frontend (Mobile)
npx create-expo-app apps/mobile --template expo-template-blank-typescript
cd apps/mobile
npx expo install starkzap starknet
npx expo install expo-camera expo-location expo-barcode-scanner
cd ../..

# Backend
mkdir -p apps/backend && cd apps/backend
npm init -y
npm install express cors dotenv helmet rate-limiter-flexible
npm install starkzap starknet
npm install pg redis ioredis
npm install qrcode uuid crypto-js
npm install typescript ts-node @types/express @types/node
cd ../..

# Smart Contracts
mkdir -p contracts/furtim
# Requires scarb (Cairo package manager) installed
cd contracts/furtim
scarb init
cd ../..
```

### 1.2 Starkzap SDK Configuration

```typescript
// packages/shared/config.ts

import { StarkSDK, sepoliaTokens, mainnetTokens } from "starkzap";

// --- Network Configuration ---
const NETWORK = process.env.STARKNET_NETWORK || "sepolia";

export const sdk = new StarkSDK({
  network: NETWORK as "sepolia" | "mainnet",
});

export const STRK = NETWORK === "mainnet"
  ? mainnetTokens.STRK
  : sepoliaTokens.STRK;

// --- Contract Addresses ---
export const CONTRACTS = {
  FURTIM_POOL:    process.env.FURTIM_POOL_CONTRACT!,
  FURTIM_REWARD:  process.env.FURTIM_REWARD_CONTRACT!,
};

// --- Cartridge Session Policies ---
// Define which contract methods the session key can call gaslessly
export const SESSION_POLICIES = [
  { target: CONTRACTS.FURTIM_POOL,   method: "create_pool" },
  { target: CONTRACTS.FURTIM_POOL,   method: "fund_pool" },
  { target: CONTRACTS.FURTIM_REWARD, method: "claim_treasure" },
  { target: CONTRACTS.FURTIM_REWARD, method: "request_random" },
];
```

### 1.3 Monorepo Structure

```
furtim/
├── apps/
│   ├── web/                    # React + Vite web app
│   │   ├── src/
│   │   │   ├── components/     # Map, QRScanner, Leaderboard, PoolCreator
│   │   │   ├── hooks/          # useWallet, useFurtim, useMap
│   │   │   ├── pages/          # Home, Hunt, Dashboard, Profile
│   │   │   ├── services/       # api.ts, starkzap.ts
│   │   │   └── store/          # Zustand state management
│   │   └── package.json
│   ├── mobile/                 # React Native + Expo mobile app
│   │   ├── src/
│   │   │   ├── screens/        # MapScreen, ScanScreen, ProfileScreen
│   │   │   ├── hooks/          # useLocation, useQRScanner
│   │   │   └── services/       # api.ts, starkzap.ts
│   │   └── package.json
│   └── backend/                # Node.js + Express API
│       ├── src/
│       │   ├── routes/         # pools.ts, qr.ts, claims.ts, leaderboard.ts
│       │   ├── services/       # starknet.ts, qr-generator.ts, gps-validator.ts
│       │   ├── middleware/     # auth.ts, rateLimit.ts, gpsVerify.ts
│       │   └── db/             # migrations, models
│       └── package.json
├── contracts/
│   └── furtim/                 # Cairo smart contracts
│       ├── src/
│       │   ├── pool.cairo      # TreasurePool contract
│       │   ├── reward.cairo    # RewardDistributor contract
│       │   ├── random.cairo    # VRF / randomness module
│       │   └── lib.cairo       # Shared types and interfaces
│       ├── tests/
│       │   └── test_furtim.cairo
│       └── Scarb.toml
├── packages/
│   └── shared/                 # Shared config, types, ABIs
│       ├── config.ts
│       ├── types.ts
│       └── abis/
└── package.json
```

---

## Phase 2 — Smart Contracts (Cairo)

### 2.1 Data Structures

```cairo
// contracts/furtim/src/lib.cairo

use starknet::ContractAddress;

#[derive(Drop, Serde, starknet::Store)]
struct TreasurePool {
    pool_id: u256,
    creator: ContractAddress,
    total_amount: u256,          // Total STRK deposited
    remaining_amount: u256,      // STRK left in pool
    total_drops: u32,            // Number of QR codes
    claimed_drops: u32,          // Number of claimed QRs
    min_reward: u256,            // Minimum reward per claim
    max_reward: u256,            // Maximum reward per claim
    is_active: bool,
    created_at: u64,
    expires_at: u64,             // Pool expiration timestamp
}

#[derive(Drop, Serde, starknet::Store)]
struct QRTreasure {
    qr_hash: felt252,            // Keccak hash of QR data
    pool_id: u256,
    is_claimed: bool,
    claimed_by: ContractAddress,
    reward_amount: u256,
    claimed_at: u64,
}

#[derive(Drop, Serde, starknet::Store)]
struct ClaimRecord {
    claimer: ContractAddress,
    pool_id: u256,
    qr_hash: felt252,
    reward_amount: u256,
    timestamp: u64,
}
```

### 2.2 Pool Contract

```cairo
// contracts/furtim/src/pool.cairo

#[starknet::interface]
trait IFurtimPool<TContractState> {
    // --- Pool Management ---
    fn create_pool(
        ref self: TContractState,
        total_amount: u256,
        total_drops: u32,
        min_reward: u256,
        max_reward: u256,
        expires_at: u64,
    ) -> u256; // Returns pool_id

    fn fund_pool(
        ref self: TContractState,
        pool_id: u256,
        amount: u256,
    );

    fn pause_pool(ref self: TContractState, pool_id: u256);
    fn resume_pool(ref self: TContractState, pool_id: u256);

    fn withdraw_remaining(
        ref self: TContractState,
        pool_id: u256,
    ) -> u256; // Returns withdrawn amount (only after expiry)

    // --- QR Registration ---
    fn register_qr_batch(
        ref self: TContractState,
        pool_id: u256,
        qr_hashes: Array<felt252>,
    );

    // --- Read Functions ---
    fn get_pool(self: @TContractState, pool_id: u256) -> TreasurePool;
    fn get_pool_count(self: @TContractState) -> u256;
    fn get_pools_by_creator(
        self: @TContractState,
        creator: ContractAddress,
    ) -> Array<u256>;
    fn is_qr_registered(
        self: @TContractState,
        pool_id: u256,
        qr_hash: felt252,
    ) -> bool;
    fn is_qr_claimed(
        self: @TContractState,
        pool_id: u256,
        qr_hash: felt252,
    ) -> bool;
}

#[starknet::contract]
mod FurtimPool {
    use starknet::{
        ContractAddress, get_caller_address, get_block_timestamp,
        get_contract_address,
    };
    use openzeppelin::token::erc20::interface::{IERC20Dispatcher, IERC20DispatcherTrait};

    #[storage]
    struct Storage {
        strk_token: ContractAddress,
        reward_contract: ContractAddress,
        pool_count: u256,
        pools: LegacyMap<u256, TreasurePool>,
        qr_registry: LegacyMap<(u256, felt252), QRTreasure>,
        creator_pools: LegacyMap<(ContractAddress, u256), u256>,
        creator_pool_count: LegacyMap<ContractAddress, u256>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        PoolCreated: PoolCreated,
        PoolFunded: PoolFunded,
        QRRegistered: QRRegistered,
        PoolPaused: PoolPaused,
        PoolExpired: PoolExpired,
    }

    #[derive(Drop, starknet::Event)]
    struct PoolCreated {
        pool_id: u256,
        creator: ContractAddress,
        total_amount: u256,
        total_drops: u32,
    }

    #[derive(Drop, starknet::Event)]
    struct PoolFunded {
        pool_id: u256,
        funder: ContractAddress,
        amount: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct QRRegistered {
        pool_id: u256,
        qr_hash: felt252,
    }

    #[derive(Drop, starknet::Event)]
    struct PoolPaused {
        pool_id: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct PoolExpired {
        pool_id: u256,
        withdrawn: u256,
    }

    #[constructor]
    fn constructor(
        ref self: ContractState,
        strk_token: ContractAddress,
        reward_contract: ContractAddress,
    ) {
        self.strk_token.write(strk_token);
        self.reward_contract.write(reward_contract);
        self.pool_count.write(0);
    }

    #[abi(embed_v0)]
    impl FurtimPoolImpl of super::IFurtimPool<ContractState> {
        fn create_pool(
            ref self: ContractState,
            total_amount: u256,
            total_drops: u32,
            min_reward: u256,
            max_reward: u256,
            expires_at: u64,
        ) -> u256 {
            let caller = get_caller_address();
            let now = get_block_timestamp();

            // Validations
            assert(total_amount > 0, 'Amount must be > 0');
            assert(total_drops > 0, 'Drops must be > 0');
            assert(min_reward <= max_reward, 'Min > Max reward');
            assert(
                min_reward * total_drops.into() <= total_amount,
                'Insufficient for min rewards'
            );
            assert(expires_at > now, 'Expiry must be in future');

            // Transfer STRK from creator to this contract
            let strk = IERC20Dispatcher {
                contract_address: self.strk_token.read()
            };
            strk.transfer_from(caller, get_contract_address(), total_amount);

            // Create pool
            let pool_id = self.pool_count.read() + 1;
            self.pool_count.write(pool_id);

            let pool = TreasurePool {
                pool_id,
                creator: caller,
                total_amount,
                remaining_amount: total_amount,
                total_drops,
                claimed_drops: 0,
                min_reward,
                max_reward,
                is_active: true,
                created_at: now,
                expires_at,
            };

            self.pools.write(pool_id, pool);

            // Track creator's pools
            let count = self.creator_pool_count.read(caller);
            self.creator_pools.write((caller, count), pool_id);
            self.creator_pool_count.write(caller, count + 1);

            self.emit(PoolCreated {
                pool_id, creator: caller, total_amount, total_drops
            });

            pool_id
        }

        fn register_qr_batch(
            ref self: ContractState,
            pool_id: u256,
            qr_hashes: Array<felt252>,
        ) {
            let pool = self.pools.read(pool_id);
            let caller = get_caller_address();
            assert(caller == pool.creator, 'Only creator can register QRs');
            assert(pool.is_active, 'Pool is not active');

            let mut i: u32 = 0;
            loop {
                if i >= qr_hashes.len() {
                    break;
                }
                let qr_hash = *qr_hashes.at(i);

                let treasure = QRTreasure {
                    qr_hash,
                    pool_id,
                    is_claimed: false,
                    claimed_by: starknet::contract_address_const::<0>(),
                    reward_amount: 0,
                    claimed_at: 0,
                };
                self.qr_registry.write((pool_id, qr_hash), treasure);

                self.emit(QRRegistered { pool_id, qr_hash });
                i += 1;
            };
        }

        // ... remaining implementations (pause, resume, withdraw, reads)
    }
}
```

### 2.3 Reward Contract with On-Chain Randomness

```cairo
// contracts/furtim/src/reward.cairo

#[starknet::interface]
trait IFurtimReward<TContractState> {
    /// Claim a treasure by providing the QR hash.
    /// Random reward amount is computed on-chain.
    fn claim_treasure(
        ref self: TContractState,
        pool_id: u256,
        qr_hash: felt252,
    ) -> u256; // Returns reward amount

    /// Read claim history for a user
    fn get_claims_by_user(
        self: @TContractState,
        user: ContractAddress,
    ) -> Array<ClaimRecord>;

    /// Get total claimed by a user across all pools
    fn get_total_claimed(
        self: @TContractState,
        user: ContractAddress,
    ) -> u256;

    /// Leaderboard: top N claimers by total reward
    fn get_leaderboard(
        self: @TContractState,
        pool_id: u256,
        limit: u32,
    ) -> Array<(ContractAddress, u256)>;
}

#[starknet::contract]
mod FurtimReward {
    use starknet::{
        ContractAddress, get_caller_address, get_block_timestamp,
        get_block_info, get_tx_info,
    };
    use core::pedersen::pedersen;
    use openzeppelin::token::erc20::interface::{IERC20Dispatcher, IERC20DispatcherTrait};

    #[storage]
    struct Storage {
        pool_contract: ContractAddress,
        strk_token: ContractAddress,
        nonce: u256,
        user_claims: LegacyMap<(ContractAddress, u256), ClaimRecord>,
        user_claim_count: LegacyMap<ContractAddress, u256>,
        user_total_claimed: LegacyMap<ContractAddress, u256>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        TreasureClaimed: TreasureClaimed,
    }

    #[derive(Drop, starknet::Event)]
    struct TreasureClaimed {
        pool_id: u256,
        qr_hash: felt252,
        claimer: ContractAddress,
        reward_amount: u256,
        timestamp: u64,
    }

    #[abi(embed_v0)]
    impl FurtimRewardImpl of super::IFurtimReward<ContractState> {
        fn claim_treasure(
            ref self: ContractState,
            pool_id: u256,
            qr_hash: felt252,
        ) -> u256 {
            let caller = get_caller_address();
            let now = get_block_timestamp();

            // 1. Verify QR is registered and unclaimed (calls pool contract)
            let pool_dispatcher = IFurtimPoolDispatcher {
                contract_address: self.pool_contract.read()
            };
            assert(
                pool_dispatcher.is_qr_registered(pool_id, qr_hash),
                'QR not registered'
            );
            assert(
                !pool_dispatcher.is_qr_claimed(pool_id, qr_hash),
                'QR already claimed'
            );

            let pool = pool_dispatcher.get_pool(pool_id);
            assert(pool.is_active, 'Pool not active');
            assert(now < pool.expires_at, 'Pool expired');
            assert(pool.remaining_amount > 0, 'Pool exhausted');

            // 2. Generate fair random reward amount
            let reward = self._compute_random_reward(
                pool_id,
                qr_hash,
                caller,
                pool.min_reward,
                pool.max_reward,
                pool.remaining_amount,
                pool.total_drops - pool.claimed_drops,
            );

            // 3. Transfer STRK reward to claimer
            let strk = IERC20Dispatcher {
                contract_address: self.strk_token.read()
            };
            strk.transfer(caller, reward);

            // 4. Update pool state (remaining_amount, claimed_drops, etc.)
            // ... (calls back to pool contract to update state)

            // 5. Record claim
            let claim = ClaimRecord {
                claimer: caller,
                pool_id,
                qr_hash,
                reward_amount: reward,
                timestamp: now,
            };
            let count = self.user_claim_count.read(caller);
            self.user_claims.write((caller, count), claim);
            self.user_claim_count.write(caller, count + 1);

            let total = self.user_total_claimed.read(caller);
            self.user_total_claimed.write(caller, total + reward);

            self.emit(TreasureClaimed {
                pool_id, qr_hash, claimer: caller, reward_amount: reward, timestamp: now,
            });

            reward
        }
    }

    #[generate_trait]
    impl InternalFunctions of InternalFunctionsTrait {
        /// Fair random reward selection using Pedersen hash.
        ///
        /// Seed = pedersen(pedersen(block_timestamp, tx_hash), pedersen(qr_hash, nonce))
        ///
        /// The reward is bounded between [min_reward, max_reward] and also
        /// ensures enough remains in the pool for remaining drops at min_reward.
        fn _compute_random_reward(
            ref self: ContractState,
            pool_id: u256,
            qr_hash: felt252,
            caller: ContractAddress,
            min_reward: u256,
            max_reward: u256,
            remaining_amount: u256,
            remaining_drops: u32,
        ) -> u256 {
            // Increment nonce for uniqueness
            let nonce = self.nonce.read() + 1;
            self.nonce.write(nonce);

            // Build entropy from multiple sources
            let block_ts: felt252 = get_block_timestamp().into();
            let tx_info = get_tx_info().unbox();
            let tx_hash = tx_info.transaction_hash;

            let hash_a = pedersen(block_ts, tx_hash);
            let hash_b = pedersen(qr_hash, nonce.try_into().unwrap());
            let seed = pedersen(hash_a, hash_b);

            // Convert seed to u256 and compute reward in range
            let seed_u256: u256 = seed.into();
            let range = max_reward - min_reward;

            let mut reward = min_reward;
            if range > 0 {
                reward = min_reward + (seed_u256 % (range + 1));
            }

            // Safety: ensure enough remains for other drops at min_reward
            let reserved = min_reward * (remaining_drops - 1).into();
            let max_available = remaining_amount - reserved;
            if reward > max_available {
                reward = max_available;
            }

            reward
        }
    }
}
```

### 2.4 Pragma VRF Integration (Enhanced Randomness)

For production-grade verifiable randomness, integrate **Pragma VRF**:

```cairo
// contracts/furtim/src/random.cairo

// Pragma VRF provides cryptographically verifiable random numbers
// that cannot be predicted or manipulated by miners/sequencers.

use pragma_lib::abi::{IRandomnessDispatcher, IRandomnessDispatcherTrait};

const PRAGMA_VRF_ADDRESS: felt252 = 0x...; // Pragma VRF contract on Starknet

#[starknet::interface]
trait IFurtimVRF<TContractState> {
    /// Request a random number from Pragma VRF for a treasure claim.
    /// This is a 2-step process: request → fulfill (callback).
    fn request_random_for_claim(
        ref self: TContractState,
        pool_id: u256,
        qr_hash: felt252,
    ) -> u64; // Returns request_id

    /// Callback from Pragma VRF with the random value.
    fn fulfill_random(
        ref self: TContractState,
        request_id: u64,
        random_value: felt252,
    );
}

// NOTE: Pragma VRF uses a request-callback pattern:
// 1. User scans QR → contract calls `request_randomness()` on Pragma
// 2. Pragma oracle fulfills the request and calls back with the random value
// 3. Callback computes reward amount and transfers STRK
//
// This adds ~1 block delay but provides cryptographic fairness guarantees.
```

### 2.5 Contract Deployment

```bash
# Build contracts
cd contracts/furtim
scarb build

# Declare on Sepolia
starkli declare target/dev/furtim_FurtimPool.contract_class.json \
  --network sepolia \
  --account ~/.starkli-wallets/deployer/account.json \
  --keystore ~/.starkli-wallets/deployer/keystore.json

# Deploy Pool Contract
starkli deploy <POOL_CLASS_HASH> \
  <STRK_TOKEN_ADDRESS> \
  <REWARD_CONTRACT_ADDRESS> \
  --network sepolia

# Deploy Reward Contract
starkli deploy <REWARD_CLASS_HASH> \
  <POOL_CONTRACT_ADDRESS> \
  <STRK_TOKEN_ADDRESS> \
  --network sepolia
```

---

## Phase 3 — Wallet & Gasless Onboarding via Starkzap

### 3.1 Social Login (No Seed Phrases)

Starkzap provides frictionless onboarding via Privy or Cartridge Controller — users sign in with Google, Apple, email, SMS, passkeys, or social accounts. No seed phrases, no browser extensions.

```typescript
// apps/web/src/services/starkzap.ts

import {
  StarkSDK,
  StarkSigner,
  OnboardStrategy,
  Amount,
  fromAddress,
  sepoliaTokens,
} from "starkzap";

const NETWORK = "sepolia"; // switch to "mainnet" for production

export const sdk = new StarkSDK({ network: NETWORK });
export const STRK = sepoliaTokens.STRK;

// --- Wallet Connection ---

export async function connectWallet() {
  const onboard = await sdk.onboard({
    strategy: OnboardStrategy.Cartridge,
    cartridge: {
      policies: [
        { target: FURTIM_POOL_ADDRESS,   method: "create_pool" },
        { target: FURTIM_POOL_ADDRESS,   method: "fund_pool" },
        { target: FURTIM_POOL_ADDRESS,   method: "register_qr_batch" },
        { target: FURTIM_REWARD_ADDRESS, method: "claim_treasure" },
      ],
    },
    deploy: "if_needed",  // Auto-deploy account on first use
  });

  const wallet = onboard.wallet;
  await wallet.ensureReady({ deploy: "if_needed" });

  return wallet;
}

// --- Alternative: Privy Strategy ---

export async function connectWalletPrivy() {
  const onboard = await sdk.onboard({
    strategy: OnboardStrategy.Privy,
    deploy: "if_needed",
  });

  return onboard.wallet;
}
```

### 3.2 Gasless Transactions (Paymaster)

All player interactions (scanning QR, claiming rewards) are **completely gasless**. The Cartridge Controller or AVNU Paymaster sponsors transaction fees.

```typescript
// apps/web/src/services/starkzap.ts (continued)

export async function claimTreasureGasless(
  wallet: any,
  poolId: string,
  qrHash: string,
) {
  // This transaction is gasless — the paymaster covers fees.
  // The user never needs to hold ETH/STRK for gas.
  const tx = await wallet.execute([
    {
      contractAddress: FURTIM_REWARD_ADDRESS,
      entrypoint: "claim_treasure",
      calldata: [poolId, qrHash],
    },
  ]);

  const receipt = await tx.wait();
  return receipt;
}
```

### 3.3 Balance & Token Operations

```typescript
// apps/web/src/hooks/useWallet.ts

import { useState, useEffect } from "react";
import { connectWallet, STRK } from "../services/starkzap";
import { Amount } from "starkzap";

export function useWallet() {
  const [wallet, setWallet] = useState<any>(null);
  const [balance, setBalance] = useState<string>("0");
  const [address, setAddress] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function connect() {
    setLoading(true);
    try {
      const w = await connectWallet();
      setWallet(w);
      setAddress(w.address);

      // Fetch STRK balance
      const bal = await w.balanceOf(STRK);
      setBalance(bal.toFormatted()); // e.g. "42.50 STRK"
    } finally {
      setLoading(false);
    }
  }

  async function refreshBalance() {
    if (!wallet) return;
    const bal = await wallet.balanceOf(STRK);
    setBalance(bal.toFormatted());
  }

  return { wallet, balance, address, loading, connect, refreshBalance };
}
```

---

## Phase 4 — QR System & Location Engine

### 4.1 QR Code Generation (Pool Creators)

Each QR encodes a unique `furtim://` deep link containing the pool ID and a secret nonce.

```typescript
// apps/backend/src/services/qr-generator.ts

import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import { keccak256, toUtf8Bytes } from "ethers";

export interface QRDrop {
  id: string;
  poolId: string;
  qrData: string;          // Raw data encoded in QR
  qrHash: string;           // On-chain hash (felt252)
  qrImageDataUrl: string;   // Base64 PNG for display/print
  latitude: number;
  longitude: number;
}

export async function generateQRDrops(
  poolId: string,
  locations: Array<{ lat: number; lng: number }>,
): Promise<QRDrop[]> {
  const drops: QRDrop[] = [];

  for (const loc of locations) {
    const nonce = uuidv4();
    const qrData = `furtim://claim/${poolId}/${nonce}`;
    const qrHash = keccak256(toUtf8Bytes(qrData));

    const qrImageDataUrl = await QRCode.toDataURL(qrData, {
      width: 512,
      margin: 2,
      color: { dark: "#1a1a2e", light: "#ffffff" },
    });

    drops.push({
      id: nonce,
      poolId,
      qrData,
      qrHash,
      qrImageDataUrl,
      latitude: loc.lat,
      longitude: loc.lng,
    });
  }

  return drops;
}
```

### 4.2 QR Scanner (Mobile + Web)

```typescript
// apps/web/src/components/QRScanner.tsx

import { Html5QrcodeScanner } from "html5-qrcode";
import { useEffect, useRef, useState } from "react";

interface QRScannerProps {
  onScan: (data: { poolId: string; nonce: string }) => void;
  onError?: (error: string) => void;
}

export function QRScanner({ onScan, onError }: QRScannerProps) {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 280, height: 280 } },
      false,
    );

    scanner.render(
      (decodedText) => {
        // Parse furtim:// deep link
        const match = decodedText.match(
          /^furtim:\/\/claim\/([^/]+)\/([^/]+)$/,
        );
        if (match) {
          setScanning(false);
          scanner.clear();
          onScan({ poolId: match[1], nonce: match[2] });
        } else {
          onError?.("Invalid QR code — not a furtim treasure");
        }
      },
      (errorMessage) => {
        // Scan errors are normal (camera noise), ignore silently
      },
    );

    scannerRef.current = scanner;
    return () => { scanner.clear(); };
  }, []);

  return (
    <div>
      {scanning && (
        <div id="qr-reader" style={{ width: "100%", maxWidth: 400 }} />
      )}
    </div>
  );
}
```

### 4.3 World Map with Treasure Markers

```typescript
// apps/web/src/components/TreasureMap.tsx

import { MapContainer, TileLayer, Marker, Popup, Circle } from "react-leaflet";
import { Icon } from "leaflet";
import { useState, useEffect } from "react";

interface TreasureSpot {
  id: string;
  poolId: string;
  poolName: string;
  lat: number;
  lng: number;
  isClaimed: boolean;
  rewardRange: string; // e.g. "5-50 STRK"
}

const treasureIcon = new Icon({
  iconUrl: "/icons/treasure-chest.png",
  iconSize: [36, 36],
});

const claimedIcon = new Icon({
  iconUrl: "/icons/treasure-claimed.png",
  iconSize: [36, 36],
  className: "opacity-50",
});

export function TreasureMap() {
  const [spots, setSpots] = useState<TreasureSpot[]>([]);
  const [userPosition, setUserPosition] = useState<[number, number] | null>(null);

  useEffect(() => {
    // Fetch active treasure spots from backend
    fetch("/api/treasures/active")
      .then((r) => r.json())
      .then(setSpots);

    // Track user location
    navigator.geolocation.watchPosition(
      (pos) => setUserPosition([pos.coords.latitude, pos.coords.longitude]),
      null,
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  }, []);

  return (
    <MapContainer
      center={userPosition || [51.505, -0.09]}
      zoom={14}
      style={{ height: "100vh", width: "100%" }}
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
      />

      {/* User position */}
      {userPosition && (
        <Circle
          center={userPosition}
          radius={50}
          pathOptions={{ color: "#6366f1", fillOpacity: 0.2 }}
        />
      )}

      {/* Treasure spots */}
      {spots.map((spot) => (
        <Marker
          key={spot.id}
          position={[spot.lat, spot.lng]}
          icon={spot.isClaimed ? claimedIcon : treasureIcon}
        >
          <Popup>
            <div className="text-center">
              <h3 className="font-bold">{spot.poolName}</h3>
              <p>Reward: {spot.rewardRange}</p>
              {spot.isClaimed ? (
                <span className="text-gray-400">Already claimed</span>
              ) : (
                <span className="text-green-500 font-semibold">
                  Available! Get within 50m to scan.
                </span>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
```

### 4.4 GPS Proximity Validation

```typescript
// apps/backend/src/services/gps-validator.ts

const EARTH_RADIUS_M = 6_371_000;
const MAX_CLAIM_DISTANCE_M = 100; // Must be within 100 meters

export interface Coordinates {
  latitude: number;
  longitude: number;
}

/**
 * Haversine formula to calculate distance between two GPS points.
 */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      sinLng * sinLng;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Validate that the user is physically near the treasure spot.
 */
export function validateProximity(
  userCoords: Coordinates,
  treasureCoords: Coordinates,
): { valid: boolean; distance: number } {
  const distance = distanceMeters(userCoords, treasureCoords);
  return {
    valid: distance <= MAX_CLAIM_DISTANCE_M,
    distance: Math.round(distance),
  };
}
```

---

## Phase 5 — Reward Claiming Flow

### 5.1 End-to-End Claim Flow

```
User scans QR code
       │
       ▼
┌──────────────────┐
│ Parse QR data     │  furtim://claim/{poolId}/{nonce}
│ (client-side)     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Send GPS + QR to  │  POST /api/claims/verify
│ backend           │  { poolId, nonce, lat, lng }
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Backend validates: │
│ • QR exists        │
│ • QR not claimed   │
│ • GPS proximity    │
│ • Rate limit OK    │
└────────┬─────────┘
         │ ✅ Valid
         ▼
┌──────────────────┐
│ Client calls       │  wallet.execute([{
│ claim_treasure()   │    contract: REWARD_CONTRACT,
│ via Starkzap       │    entrypoint: "claim_treasure",
│ (gasless)          │    calldata: [poolId, qrHash]
└────────┬─────────┘  }])
         │
         ▼
┌──────────────────┐
│ On-chain:          │
│ • Verify QR hash   │
│ • Compute random   │
│   reward amount    │
│ • Transfer STRK    │
│ • Emit event       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Client shows:      │
│ 🎉 "You won        │
│    23.7 STRK!"     │
│ Balance updated    │
└──────────────────┘
```

### 5.2 Claim Hook (React)

```typescript
// apps/web/src/hooks/useClaim.ts

import { useState } from "react";
import { useWallet } from "./useWallet";
import { keccak256, toUtf8Bytes } from "ethers";
import { FURTIM_REWARD_ADDRESS } from "../config";

interface ClaimResult {
  success: boolean;
  rewardAmount: string;
  txHash: string;
}

export function useClaim() {
  const { wallet, refreshBalance } = useWallet();
  const [claiming, setClaiming] = useState(false);
  const [result, setResult] = useState<ClaimResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function claim(poolId: string, nonce: string, userLat: number, userLng: number) {
    if (!wallet) throw new Error("Wallet not connected");

    setClaiming(true);
    setError(null);
    setResult(null);

    try {
      // Step 1: Verify with backend (GPS + QR validity)
      const verifyRes = await fetch("/api/claims/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId,
          nonce,
          latitude: userLat,
          longitude: userLng,
        }),
      });

      if (!verifyRes.ok) {
        const err = await verifyRes.json();
        throw new Error(err.message || "Verification failed");
      }

      // Step 2: Compute QR hash (same as on-chain)
      const qrData = `furtim://claim/${poolId}/${nonce}`;
      const qrHash = keccak256(toUtf8Bytes(qrData));

      // Step 3: Execute gasless on-chain claim via Starkzap
      const tx = await wallet.execute([
        {
          contractAddress: FURTIM_REWARD_ADDRESS,
          entrypoint: "claim_treasure",
          calldata: [poolId, qrHash],
        },
      ]);

      const receipt = await tx.wait();

      // Step 4: Parse reward amount from events
      // (Extract TreasureClaimed event from receipt)
      const rewardAmount = parseRewardFromReceipt(receipt);

      await refreshBalance();

      setResult({
        success: true,
        rewardAmount,
        txHash: receipt.transaction_hash,
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setClaiming(false);
    }
  }

  return { claim, claiming, result, error };
}

function parseRewardFromReceipt(receipt: any): string {
  // Parse the TreasureClaimed event to extract reward_amount
  const event = receipt.events?.find(
    (e: any) => e.keys?.[0] === /* TreasureClaimed selector */
  );
  if (event) {
    const amountRaw = BigInt(event.data[3]); // reward_amount field
    return (Number(amountRaw) / 1e18).toFixed(2);
  }
  return "?";
}
```

---

## Phase 6 — Pool Creator Dashboard

### 6.1 Pool Creation Flow

```typescript
// apps/web/src/components/CreatePool.tsx

import { useState } from "react";
import { useWallet } from "../hooks/useWallet";
import { Amount, fromAddress } from "starkzap";
import { STRK, FURTIM_POOL_ADDRESS } from "../config";

export function CreatePool() {
  const { wallet } = useWallet();
  const [totalAmount, setTotalAmount] = useState("");
  const [dropCount, setDropCount] = useState("");
  const [minReward, setMinReward] = useState("");
  const [maxReward, setMaxReward] = useState("");
  const [expiryDays, setExpiryDays] = useState("30");
  const [locations, setLocations] = useState<{lat: number; lng: number}[]>([]);
  const [creating, setCreating] = useState(false);

  async function handleCreate() {
    if (!wallet) return;
    setCreating(true);

    try {
      const amount = Amount.parse(totalAmount, STRK);
      const expiresAt = Math.floor(Date.now() / 1000) + Number(expiryDays) * 86400;

      // Step 1: Approve STRK transfer to pool contract
      const approveTx = await wallet.approve(
        STRK,
        fromAddress(FURTIM_POOL_ADDRESS),
        amount,
      );
      await approveTx.wait();

      // Step 2: Create pool on-chain
      const createTx = await wallet.execute([
        {
          contractAddress: FURTIM_POOL_ADDRESS,
          entrypoint: "create_pool",
          calldata: [
            totalAmount,         // total_amount
            dropCount,           // total_drops
            minReward,           // min_reward
            maxReward,           // max_reward
            expiresAt.toString() // expires_at
          ],
        },
      ]);
      const receipt = await createTx.wait();
      const poolId = parsePoolIdFromReceipt(receipt);

      // Step 3: Generate QR codes via backend
      const qrRes = await fetch("/api/pools/generate-qrs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poolId, locations }),
      });
      const { qrDrops, qrHashes } = await qrRes.json();

      // Step 4: Register QR hashes on-chain
      const registerTx = await wallet.execute([
        {
          contractAddress: FURTIM_POOL_ADDRESS,
          entrypoint: "register_qr_batch",
          calldata: [poolId, ...qrHashes],
        },
      ]);
      await registerTx.wait();

      alert(`Pool created! ${qrDrops.length} treasures deployed.`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="max-w-lg mx-auto p-6 space-y-4">
      <h2 className="text-2xl font-bold">Create Treasure Pool</h2>

      <input
        type="number" placeholder="Total STRK to distribute"
        value={totalAmount} onChange={(e) => setTotalAmount(e.target.value)}
        className="w-full p-3 border rounded"
      />
      <input
        type="number" placeholder="Number of QR drops"
        value={dropCount} onChange={(e) => setDropCount(e.target.value)}
        className="w-full p-3 border rounded"
      />
      <div className="flex gap-2">
        <input
          type="number" placeholder="Min reward (STRK)"
          value={minReward} onChange={(e) => setMinReward(e.target.value)}
          className="flex-1 p-3 border rounded"
        />
        <input
          type="number" placeholder="Max reward (STRK)"
          value={maxReward} onChange={(e) => setMaxReward(e.target.value)}
          className="flex-1 p-3 border rounded"
        />
      </div>
      <input
        type="number" placeholder="Expires in N days"
        value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)}
        className="w-full p-3 border rounded"
      />

      {/* Location picker (click on map to add treasure spots) */}
      <LocationPicker locations={locations} onChange={setLocations} />

      <button
        onClick={handleCreate}
        disabled={creating}
        className="w-full p-4 bg-indigo-600 text-white rounded-lg font-semibold"
      >
        {creating ? "Creating Pool..." : `Create Pool (${totalAmount} STRK)`}
      </button>
    </div>
  );
}
```

### 6.2 Pool Analytics Dashboard

```typescript
// apps/web/src/components/PoolDashboard.tsx

interface PoolStats {
  poolId: string;
  totalAmount: string;
  remainingAmount: string;
  totalDrops: number;
  claimedDrops: number;
  claimRate: string;        // e.g. "68%"
  avgReward: string;
  topClaimers: Array<{ address: string; total: string }>;
  recentClaims: Array<{
    claimer: string;
    reward: string;
    timestamp: string;
  }>;
}

// Dashboard displays:
// • Pool funding status (bar chart)
// • Claimed vs unclaimed QRs (pie chart)
// • Real-time claim feed (live updates via events)
// • Leaderboard (top treasure hunters)
// • Map view of claimed vs active spots
// • Export QR codes as printable PDF
```

---

## Phase 7 — Backend Services

### 7.1 API Routes

```typescript
// apps/backend/src/routes/index.ts

import express from "express";
import { poolRoutes } from "./pools";
import { claimRoutes } from "./claims";
import { treasureRoutes } from "./treasures";
import { leaderboardRoutes } from "./leaderboard";

const router = express.Router();

router.use("/pools",       poolRoutes);       // Pool CRUD, QR generation
router.use("/claims",      claimRoutes);      // Verify + claim flow
router.use("/treasures",   treasureRoutes);   // Active spots for map
router.use("/leaderboard", leaderboardRoutes); // Rankings

export default router;
```

### 7.2 Core API Endpoints

```
POST   /api/pools                    Create pool metadata (off-chain)
POST   /api/pools/generate-qrs      Generate QR codes for a pool
GET    /api/pools/:poolId            Get pool details
GET    /api/pools/:poolId/stats      Get pool analytics

POST   /api/claims/verify            Verify GPS + QR before on-chain claim
GET    /api/claims/history/:address  User's claim history

GET    /api/treasures/active         Active treasure spots (for map)
GET    /api/treasures/nearby?lat=&lng=  Nearby spots within radius

GET    /api/leaderboard              Global leaderboard
GET    /api/leaderboard/:poolId      Pool-specific leaderboard
```

### 7.3 Claim Verification Endpoint

```typescript
// apps/backend/src/routes/claims.ts

import { Router } from "express";
import { validateProximity } from "../services/gps-validator";
import { rateLimiter } from "../middleware/rateLimit";
import { db } from "../db";

export const claimRoutes = Router();

claimRoutes.post("/verify", rateLimiter, async (req, res) => {
  const { poolId, nonce, latitude, longitude } = req.body;

  // 1. Check QR exists in database
  const qr = await db.qrDrops.findOne({ poolId, nonce });
  if (!qr) {
    return res.status(404).json({ message: "QR treasure not found" });
  }

  // 2. Check QR not already claimed
  if (qr.isClaimed) {
    return res.status(409).json({ message: "Treasure already claimed" });
  }

  // 3. Validate GPS proximity (must be within 100m)
  const proximity = validateProximity(
    { latitude, longitude },
    { latitude: qr.latitude, longitude: qr.longitude },
  );

  if (!proximity.valid) {
    return res.status(403).json({
      message: `Too far from treasure (${proximity.distance}m away, need < 100m)`,
    });
  }

  // 4. Return approval for on-chain claim
  return res.json({
    approved: true,
    poolId,
    qrHash: qr.qrHash,
    distance: proximity.distance,
  });
});
```

### 7.4 Event Indexer

```typescript
// apps/backend/src/services/event-indexer.ts

import { RpcProvider } from "starknet";

const provider = new RpcProvider({
  nodeUrl: process.env.STARKNET_RPC_URL,
});

/**
 * Listen for TreasureClaimed events and update database.
 * This keeps the off-chain state in sync with on-chain truth.
 */
export async function startEventIndexer() {
  const lastBlock = await getLastIndexedBlock();

  // Poll for new events periodically
  setInterval(async () => {
    const events = await provider.getEvents({
      from_block: { block_number: lastBlock },
      to_block: "latest",
      address: FURTIM_REWARD_ADDRESS,
      keys: [
        [/* TreasureClaimed event selector */],
      ],
      chunk_size: 100,
    });

    for (const event of events.events) {
      const poolId = event.data[0];
      const qrHash = event.data[1];
      const claimer = event.data[2];
      const rewardAmount = event.data[3];

      // Update QR as claimed in database
      await db.qrDrops.updateOne(
        { qrHash },
        {
          $set: {
            isClaimed: true,
            claimedBy: claimer,
            rewardAmount,
            claimedAt: new Date(),
          },
        },
      );

      // Update leaderboard
      await db.leaderboard.upsert(claimer, rewardAmount);
    }

    await updateLastIndexedBlock(events.continuation_token);
  }, 5000); // Poll every 5 seconds
}
```

---

## Phase 8 — Security & Anti-Cheat

### 8.1 Anti-Spoofing Measures

| Threat                          | Mitigation                                                   |
|---------------------------------|--------------------------------------------------------------|
| **GPS Spoofing**                | Server-side proximity check + device attestation (SafetyNet/DeviceCheck) |
| **QR Replay Attack**            | One-time claim enforced on-chain (`is_claimed` flag)         |
| **Sybil Attacks (multi-account)** | Rate limiting per IP + wallet + device fingerprint          |
| **Front-running**               | QR hash is pre-committed; only valid hash can claim          |
| **Random Manipulation**         | Pragma VRF for verifiable randomness (production)            |
| **Pool Drainage**               | Min-reward reservation ensures all drops are claimable       |

### 8.2 Rate Limiting

```typescript
// apps/backend/src/middleware/rateLimit.ts

import { RateLimiterRedis } from "rate-limiter-flexible";
import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL);

// Max 5 claim attempts per minute per IP
const claimLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "furtim_claim",
  points: 5,
  duration: 60,
});

// Max 1 claim per 10 seconds per wallet address
const walletLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "furtim_wallet",
  points: 1,
  duration: 10,
});

export async function rateLimiter(req: any, res: any, next: any) {
  try {
    await claimLimiter.consume(req.ip);
    if (req.body.walletAddress) {
      await walletLimiter.consume(req.body.walletAddress);
    }
    next();
  } catch {
    res.status(429).json({ message: "Too many attempts. Please wait." });
  }
}
```

### 8.3 Smart Contract Security Checklist

- [ ] Reentrancy guards on all state-modifying functions
- [ ] Integer overflow/underflow protection (Cairo handles natively)
- [ ] Access control: only pool creator can register QRs, pause/resume pool
- [ ] Withdrawal only after pool expiry (time-locked)
- [ ] Min-reward reservation prevents pool exhaustion before all drops claimed
- [ ] Event emission for all state changes (transparency)
- [ ] Formal verification of reward calculation bounds

---

## Phase 9 — Testing Strategy

### 9.1 Smart Contract Tests

```cairo
// contracts/furtim/tests/test_furtim.cairo

#[cfg(test)]
mod tests {
    use super::*;
    use starknet::testing;

    #[test]
    fn test_create_pool() {
        // Deploy contracts, create pool, verify state
    }

    #[test]
    fn test_claim_treasure_success() {
        // Register QR, claim, verify reward transferred
    }

    #[test]
    #[should_panic(expected: ('QR already claimed',))]
    fn test_double_claim_reverts() {
        // Try claiming same QR twice → should fail
    }

    #[test]
    fn test_random_reward_bounds() {
        // Verify reward is always within [min_reward, max_reward]
    }

    #[test]
    fn test_pool_exhaustion_protection() {
        // Verify min_reward * remaining_drops <= remaining_amount
    }

    #[test]
    fn test_expired_pool_withdrawal() {
        // Creator can withdraw remaining funds after expiry
    }
}
```

### 9.2 Integration Tests (TypeScript)

```typescript
// apps/backend/tests/integration/claim-flow.test.ts

import { StarkSDK, sepoliaTokens } from "starkzap";

describe("furtim Claim Flow (Sepolia)", () => {
  let sdk: StarkSDK;
  let wallet: any;

  beforeAll(async () => {
    sdk = new StarkSDK({ network: "sepolia" });
    wallet = await sdk.connectWallet({
      account: { signer: new StarkSigner(TEST_PRIVATE_KEY) },
    });
  });

  test("Create pool → Register QR → Claim → Verify reward", async () => {
    // 1. Create pool with 100 STRK, 10 drops
    // 2. Register 10 QR hashes
    // 3. Claim one QR
    // 4. Verify STRK balance increased
    // 5. Verify QR marked as claimed
    // 6. Verify double-claim fails
  });

  test("GPS proximity validation rejects distant claims", async () => {
    // Backend should reject claims from wrong GPS coordinates
  });

  test("Gasless claim works without ETH balance", async () => {
    // User with 0 ETH can still claim via paymaster
  });
});
```

### 9.3 Load Testing

```bash
# Simulate 100 concurrent claims
npx artillery run tests/load/claim-stress.yml
```

---

## Phase 10 — Deployment & Launch

### 10.1 Deployment Pipeline

```
┌─────────────┐    ┌──────────────┐    ┌──────────────┐
│  Development │ →  │   Staging     │ →  │  Production   │
│  (Local)     │    │  (Sepolia)    │    │  (Mainnet)    │
│              │    │              │    │              │
│ • Unit tests │    │ • Integration │    │ • Audit pass  │
│ • Local node │    │ • E2E tests   │    │ • Mainnet     │
│              │    │ • Testnet STRK│    │   contracts   │
└─────────────┘    └──────────────┘    └──────────────┘
```

### 10.2 Deployment Steps

1. **Contracts**
   ```bash
   # Sepolia
   scarb build
   starkli declare --network sepolia ...
   starkli deploy --network sepolia ...

   # Mainnet (after audit)
   starkli declare --network mainnet ...
   starkli deploy --network mainnet ...
   ```

2. **Backend**
   ```bash
   # Deploy to Railway / Render / AWS
   docker build -t furtim-backend .
   docker push <registry>/furtim-backend
   ```

3. **Frontend**
   ```bash
   # Deploy to Vercel / Netlify
   cd apps/web && npm run build
   vercel deploy --prod
   ```

4. **Mobile**
   ```bash
   # Build with EAS
   cd apps/mobile
   eas build --platform all
   eas submit --platform all
   ```

### 10.3 Environment Variables

```bash
# .env.production
STARKNET_NETWORK=mainnet
STARKNET_RPC_URL=https://starknet-mainnet.g.alchemy.com/v2/<KEY>
FURTIM_POOL_CONTRACT=0x...
FURTIM_REWARD_CONTRACT=0x...
STRK_TOKEN_ADDRESS=0x04718f5a0fc34cc1af16a1cdee98ffb20c31f5cd61d6ab07201858f4287c938d
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
PRIVY_APP_ID=...
CARTRIDGE_RPC_URL=...
```

---

## Timeline & Milestones

| Week  | Phase                              | Deliverable                                     |
|-------|------------------------------------|-------------------------------------------------|
| 1–2   | Phase 1–2: Setup + Contracts       | Cairo contracts compiled & tested locally        |
| 3     | Phase 2: Contract deployment       | Contracts deployed on Sepolia                    |
| 4     | Phase 3: Starkzap integration      | Wallet connect, gasless claims working           |
| 5–6   | Phase 4: QR + Map system           | QR generation, scanning, world map               |
| 7     | Phase 5: Claim flow                | Full scan → claim → reward flow on Sepolia       |
| 8     | Phase 6: Creator dashboard         | Pool creation, analytics, QR management          |
| 9     | Phase 7: Backend + indexer         | API, event indexer, database                     |
| 10    | Phase 8: Security hardening        | Anti-cheat, rate limiting, GPS validation        |
| 11    | Phase 9: Testing                   | Full test suite, load testing                    |
| 12    | Phase 10: Mainnet launch           | Contract audit → mainnet deploy → app launch     |

**Total: ~12 weeks to production MVP**

---

## Appendix — Funding & Resources

### Starknet Foundation Grants

- **Seed Grants**: Up to $25K in STRK — ideal for furtim MVP
- **Growth Grants**: Up to $1M — for scaling and user acquisition
- **Bitcoin Builder Grants**: Dedicated track for BTC-integrated apps
- Apply at: [starknet.io/grants](https://www.starknet.io/grants)

### Key Resources

| Resource                     | Link                                                    |
|------------------------------|---------------------------------------------------------|
| Starkzap SDK Docs            | https://docs.starknet.io/build/starkzap/overview        |
| Starkzap GitHub              | https://github.com/keep-starknet-strange/starkzap       |
| Starkzap Examples            | https://docs.starknet.io/build/starkzap/examples        |
| Starknet Cairo Docs          | https://docs.starknet.io/documentation/                  |
| Pragma VRF                   | https://docs.pragma.build/Resources/Cairo%201/randomness |
| OpenZeppelin Cairo Contracts | https://github.com/OpenZeppelin/cairo-contracts          |
| Scarb (Cairo Package Manager)| https://docs.swmansion.com/scarb/                        |
| Starkli (CLI)                | https://github.com/xJonathanLEI/starkli                 |

---

> **furtim** — *Seek. Scan. Earn.* 🗺️📱💎
