use starknet::ContractAddress;

#[starknet::interface]
pub trait IFurtimReward<TContractState> {
    fn claim_treasure(ref self: TContractState, pool_id: u256, qr_hash: felt252) -> u256;

    fn get_user_claim_count(self: @TContractState, user: ContractAddress) -> u256;
    fn get_user_total_claimed(self: @TContractState, user: ContractAddress) -> u256;
    fn get_nonce(self: @TContractState) -> u256;
}

#[starknet::contract]
pub mod FurtimReward {
    use starknet::{ContractAddress, get_caller_address, get_block_timestamp, get_tx_info};
    use starknet::storage::{
        Map, StorageMapReadAccess, StorageMapWriteAccess, StoragePointerReadAccess,
        StoragePointerWriteAccess,
    };
    use core::pedersen::pedersen;

    // Import pool interface
    use super::IFurtimRewardDispatcher;

    #[starknet::interface]
    trait IPoolContract<TContractState> {
        fn get_pool_is_active(self: @TContractState, pool_id: u256) -> bool;
        fn get_pool_expires_at(self: @TContractState, pool_id: u256) -> u64;
        fn get_pool_remaining_amount(self: @TContractState, pool_id: u256) -> u256;
        fn get_pool_min_reward(self: @TContractState, pool_id: u256) -> u256;
        fn get_pool_max_reward(self: @TContractState, pool_id: u256) -> u256;
        fn get_pool_total_drops(self: @TContractState, pool_id: u256) -> u32;
        fn get_pool_claimed_drops(self: @TContractState, pool_id: u256) -> u32;
        fn is_qr_registered(self: @TContractState, pool_id: u256, qr_hash: felt252) -> bool;
        fn is_qr_claimed(self: @TContractState, pool_id: u256, qr_hash: felt252) -> bool;
        fn mark_qr_claimed(
            ref self: TContractState,
            pool_id: u256,
            qr_hash: felt252,
            claimer: ContractAddress,
            reward_amount: u256,
        );
    }

    #[storage]
    struct Storage {
        pool_contract: ContractAddress,
        nonce: u256,
        // User tracking
        user_claim_count: Map<ContractAddress, u256>,
        user_total_claimed: Map<ContractAddress, u256>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        TreasureClaimed: TreasureClaimed,
    }

    #[derive(Drop, starknet::Event)]
    pub struct TreasureClaimed {
        #[key]
        pub pool_id: u256,
        #[key]
        pub claimer: ContractAddress,
        pub qr_hash: felt252,
        pub reward_amount: u256,
        pub timestamp: u64,
    }

    #[constructor]
    fn constructor(ref self: ContractState, pool_contract: ContractAddress) {
        self.pool_contract.write(pool_contract);
        self.nonce.write(0);
    }

    #[abi(embed_v0)]
    impl FurtimRewardImpl of super::IFurtimReward<ContractState> {
        fn claim_treasure(ref self: ContractState, pool_id: u256, qr_hash: felt252) -> u256 {
            let caller = get_caller_address();
            let now = get_block_timestamp();

            let pool = IPoolContractDispatcher { contract_address: self.pool_contract.read() };

            // Verify QR is registered and unclaimed
            assert(pool.is_qr_registered(pool_id, qr_hash), 'QR not registered');
            assert(!pool.is_qr_claimed(pool_id, qr_hash), 'QR already claimed');

            // Verify pool is active and not expired
            assert(pool.get_pool_is_active(pool_id), 'Pool not active');
            assert(now < pool.get_pool_expires_at(pool_id), 'Pool expired');

            let remaining = pool.get_pool_remaining_amount(pool_id);
            assert(remaining > 0, 'Pool exhausted');

            // Compute random reward
            let min_reward = pool.get_pool_min_reward(pool_id);
            let max_reward = pool.get_pool_max_reward(pool_id);
            let total_drops = pool.get_pool_total_drops(pool_id);
            let claimed_drops = pool.get_pool_claimed_drops(pool_id);
            let remaining_drops = total_drops - claimed_drops;

            let reward = self
                ._compute_random_reward(
                    pool_id, qr_hash, caller, min_reward, max_reward, remaining, remaining_drops,
                );

            // Mark as claimed and transfer reward (via pool contract)
            pool.mark_qr_claimed(pool_id, qr_hash, caller, reward);

            // Update user stats
            let count = self.user_claim_count.read(caller);
            self.user_claim_count.write(caller, count + 1);

            let total = self.user_total_claimed.read(caller);
            self.user_total_claimed.write(caller, total + reward);

            self
                .emit(
                    TreasureClaimed {
                        pool_id, claimer: caller, qr_hash, reward_amount: reward, timestamp: now,
                    },
                );

            reward
        }

        fn get_user_claim_count(self: @ContractState, user: ContractAddress) -> u256 {
            self.user_claim_count.read(user)
        }

        fn get_user_total_claimed(self: @ContractState, user: ContractAddress) -> u256 {
            self.user_total_claimed.read(user)
        }

        fn get_nonce(self: @ContractState) -> u256 {
            self.nonce.read()
        }
    }

    #[generate_trait]
    impl InternalFunctions of InternalFunctionsTrait {
        /// Fair random reward selection using Pedersen hash.
        /// Seed = pedersen(pedersen(timestamp, tx_hash), pedersen(qr_hash, nonce))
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
            // Increment nonce
            let nonce = self.nonce.read() + 1;
            self.nonce.write(nonce);

            // Build entropy from multiple sources
            let block_ts: felt252 = get_block_timestamp().into();
            let tx_info = get_tx_info().unbox();
            let tx_hash = tx_info.transaction_hash;

            let hash_a = pedersen(block_ts, tx_hash);
            let nonce_felt: felt252 = nonce.try_into().unwrap();
            let hash_b = pedersen(qr_hash, nonce_felt);
            let seed = pedersen(hash_a, hash_b);

            // Convert to u256 for arithmetic
            let seed_u256: u256 = seed.into();
            let range = max_reward - min_reward;

            let mut reward = min_reward;
            if range > 0 {
                reward = min_reward + (seed_u256 % (range + 1));
            }

            // Safety: ensure enough remains for other drops at min_reward
            if remaining_drops > 1 {
                let reserved: u256 = min_reward * (remaining_drops - 1).into();
                if remaining_amount > reserved {
                    let max_available = remaining_amount - reserved;
                    if reward > max_available {
                        reward = max_available;
                    }
                } else {
                    reward = min_reward;
                }
            }

            // Final cap: never exceed remaining
            if reward > remaining_amount {
                reward = remaining_amount;
            }

            reward
        }
    }
}
