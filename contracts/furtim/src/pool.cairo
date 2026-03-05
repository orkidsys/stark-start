use starknet::ContractAddress;

#[starknet::interface]
pub trait IFurtimPool<TContractState> {
    fn create_pool(
        ref self: TContractState,
        total_amount: u256,
        total_drops: u32,
        min_reward: u256,
        max_reward: u256,
        expires_at: u64,
    ) -> u256;

    fn fund_pool(ref self: TContractState, pool_id: u256, amount: u256);

    fn register_qr(ref self: TContractState, pool_id: u256, qr_hash: felt252);

    fn register_qr_batch(
        ref self: TContractState, pool_id: u256, qr_hashes: Array<felt252>,
    );

    fn mark_qr_claimed(
        ref self: TContractState,
        pool_id: u256,
        qr_hash: felt252,
        claimer: ContractAddress,
        reward_amount: u256,
    );

    fn pause_pool(ref self: TContractState, pool_id: u256);
    fn resume_pool(ref self: TContractState, pool_id: u256);
    fn withdraw_remaining(ref self: TContractState, pool_id: u256) -> u256;

    // ─── Read Functions ───
    fn get_pool_count(self: @TContractState) -> u256;
    fn get_pool_creator(self: @TContractState, pool_id: u256) -> ContractAddress;
    fn get_pool_total_amount(self: @TContractState, pool_id: u256) -> u256;
    fn get_pool_remaining_amount(self: @TContractState, pool_id: u256) -> u256;
    fn get_pool_total_drops(self: @TContractState, pool_id: u256) -> u32;
    fn get_pool_claimed_drops(self: @TContractState, pool_id: u256) -> u32;
    fn get_pool_min_reward(self: @TContractState, pool_id: u256) -> u256;
    fn get_pool_max_reward(self: @TContractState, pool_id: u256) -> u256;
    fn get_pool_is_active(self: @TContractState, pool_id: u256) -> bool;
    fn get_pool_expires_at(self: @TContractState, pool_id: u256) -> u64;
    fn is_qr_registered(self: @TContractState, pool_id: u256, qr_hash: felt252) -> bool;
    fn is_qr_claimed(self: @TContractState, pool_id: u256, qr_hash: felt252) -> bool;
    fn get_reward_contract(self: @TContractState) -> ContractAddress;
}

#[starknet::contract]
pub mod FurtimPool {
    use starknet::{ContractAddress, get_caller_address, get_block_timestamp, get_contract_address};
    use starknet::storage::{
        Map, StorageMapReadAccess, StorageMapWriteAccess, StoragePointerReadAccess,
        StoragePointerWriteAccess,
    };
    use core::starknet::SyscallResultTrait;

    #[storage]
    struct Storage {
        owner: ContractAddress,
        strk_token: ContractAddress,
        reward_contract: ContractAddress,
        pool_count: u256,
        // Pool fields stored individually
        pool_creator: Map<u256, ContractAddress>,
        pool_total_amount: Map<u256, u256>,
        pool_remaining_amount: Map<u256, u256>,
        pool_total_drops: Map<u256, u32>,
        pool_claimed_drops: Map<u256, u32>,
        pool_min_reward: Map<u256, u256>,
        pool_max_reward: Map<u256, u256>,
        pool_is_active: Map<u256, bool>,
        pool_created_at: Map<u256, u64>,
        pool_expires_at: Map<u256, u64>,
        // QR registry: (pool_id, qr_hash) -> registered
        qr_registered: Map<(u256, felt252), bool>,
        qr_claimed: Map<(u256, felt252), bool>,
        qr_claimed_by: Map<(u256, felt252), ContractAddress>,
        qr_reward_amount: Map<(u256, felt252), u256>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    pub enum Event {
        PoolCreated: PoolCreated,
        PoolFunded: PoolFunded,
        PoolPaused: PoolPaused,
        PoolResumed: PoolResumed,
        PoolWithdrawn: PoolWithdrawn,
        QRRegistered: QRRegistered,
        QRClaimed: QRClaimed,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PoolCreated {
        #[key]
        pub pool_id: u256,
        pub creator: ContractAddress,
        pub total_amount: u256,
        pub total_drops: u32,
        pub min_reward: u256,
        pub max_reward: u256,
        pub expires_at: u64,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PoolFunded {
        #[key]
        pub pool_id: u256,
        pub funder: ContractAddress,
        pub amount: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PoolPaused {
        #[key]
        pub pool_id: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PoolResumed {
        #[key]
        pub pool_id: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct PoolWithdrawn {
        #[key]
        pub pool_id: u256,
        pub amount: u256,
    }

    #[derive(Drop, starknet::Event)]
    pub struct QRRegistered {
        #[key]
        pub pool_id: u256,
        pub qr_hash: felt252,
    }

    #[derive(Drop, starknet::Event)]
    pub struct QRClaimed {
        #[key]
        pub pool_id: u256,
        pub qr_hash: felt252,
        pub claimer: ContractAddress,
        pub reward_amount: u256,
    }

    // Minimal ERC20 interface for STRK transfers
    #[starknet::interface]
    trait IERC20<TContractState> {
        fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
        fn transfer_from(
            ref self: TContractState,
            sender: ContractAddress,
            recipient: ContractAddress,
            amount: u256,
        ) -> bool;
        fn balance_of(self: @TContractState, account: ContractAddress) -> u256;
    }

    #[constructor]
    fn constructor(
        ref self: ContractState,
        owner: ContractAddress,
        strk_token: ContractAddress,
        reward_contract: ContractAddress,
    ) {
        self.owner.write(owner);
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
            assert(expires_at > now, 'Expiry must be in future');

            let min_required: u256 = min_reward * total_drops.into();
            assert(min_required <= total_amount, 'Insufficient for min rewards');

            // Transfer STRK from creator to this contract
            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            strk.transfer_from(caller, get_contract_address(), total_amount);

            // Increment pool count
            let pool_id = self.pool_count.read() + 1;
            self.pool_count.write(pool_id);

            // Store pool data
            self.pool_creator.write(pool_id, caller);
            self.pool_total_amount.write(pool_id, total_amount);
            self.pool_remaining_amount.write(pool_id, total_amount);
            self.pool_total_drops.write(pool_id, total_drops);
            self.pool_claimed_drops.write(pool_id, 0);
            self.pool_min_reward.write(pool_id, min_reward);
            self.pool_max_reward.write(pool_id, max_reward);
            self.pool_is_active.write(pool_id, true);
            self.pool_created_at.write(pool_id, now);
            self.pool_expires_at.write(pool_id, expires_at);

            self
                .emit(
                    PoolCreated {
                        pool_id, creator: caller, total_amount, total_drops, min_reward, max_reward, expires_at,
                    },
                );

            pool_id
        }

        fn fund_pool(ref self: ContractState, pool_id: u256, amount: u256) {
            let caller = get_caller_address();
            assert(self.pool_is_active.read(pool_id), 'Pool not active');

            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            strk.transfer_from(caller, get_contract_address(), amount);

            let remaining = self.pool_remaining_amount.read(pool_id);
            self.pool_remaining_amount.write(pool_id, remaining + amount);

            let total = self.pool_total_amount.read(pool_id);
            self.pool_total_amount.write(pool_id, total + amount);

            self.emit(PoolFunded { pool_id, funder: caller, amount });
        }

        fn register_qr(ref self: ContractState, pool_id: u256, qr_hash: felt252) {
            let caller = get_caller_address();
            let creator = self.pool_creator.read(pool_id);
            assert(caller == creator, 'Only creator can register QRs');
            assert(self.pool_is_active.read(pool_id), 'Pool not active');
            assert(!self.qr_registered.read((pool_id, qr_hash)), 'QR already registered');

            self.qr_registered.write((pool_id, qr_hash), true);
            self.emit(QRRegistered { pool_id, qr_hash });
        }

        fn register_qr_batch(
            ref self: ContractState, pool_id: u256, qr_hashes: Array<felt252>,
        ) {
            let caller = get_caller_address();
            let creator = self.pool_creator.read(pool_id);
            assert(caller == creator, 'Only creator can register QRs');
            assert(self.pool_is_active.read(pool_id), 'Pool not active');

            let mut i: u32 = 0;
            let len = qr_hashes.len();
            while i < len {
                let qr_hash = *qr_hashes.at(i);
                if !self.qr_registered.read((pool_id, qr_hash)) {
                    self.qr_registered.write((pool_id, qr_hash), true);
                    self.emit(QRRegistered { pool_id, qr_hash });
                }
                i += 1;
            };
        }

        fn mark_qr_claimed(
            ref self: ContractState,
            pool_id: u256,
            qr_hash: felt252,
            claimer: ContractAddress,
            reward_amount: u256,
        ) {
            // Only the reward contract can call this
            let caller = get_caller_address();
            assert(caller == self.reward_contract.read(), 'Only reward contract');
            assert(self.qr_registered.read((pool_id, qr_hash)), 'QR not registered');
            assert(!self.qr_claimed.read((pool_id, qr_hash)), 'QR already claimed');

            self.qr_claimed.write((pool_id, qr_hash), true);
            self.qr_claimed_by.write((pool_id, qr_hash), claimer);
            self.qr_reward_amount.write((pool_id, qr_hash), reward_amount);

            let remaining = self.pool_remaining_amount.read(pool_id);
            assert(remaining >= reward_amount, 'Insufficient pool balance');
            self.pool_remaining_amount.write(pool_id, remaining - reward_amount);

            let claimed = self.pool_claimed_drops.read(pool_id);
            self.pool_claimed_drops.write(pool_id, claimed + 1);

            // Transfer STRK reward to claimer
            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            strk.transfer(claimer, reward_amount);

            self.emit(QRClaimed { pool_id, qr_hash, claimer, reward_amount });
        }

        fn pause_pool(ref self: ContractState, pool_id: u256) {
            let caller = get_caller_address();
            assert(caller == self.pool_creator.read(pool_id), 'Only creator');
            self.pool_is_active.write(pool_id, false);
            self.emit(PoolPaused { pool_id });
        }

        fn resume_pool(ref self: ContractState, pool_id: u256) {
            let caller = get_caller_address();
            assert(caller == self.pool_creator.read(pool_id), 'Only creator');
            self.pool_is_active.write(pool_id, true);
            self.emit(PoolResumed { pool_id });
        }

        fn withdraw_remaining(ref self: ContractState, pool_id: u256) -> u256 {
            let caller = get_caller_address();
            let creator = self.pool_creator.read(pool_id);
            assert(caller == creator, 'Only creator');

            let now = get_block_timestamp();
            let expires = self.pool_expires_at.read(pool_id);
            assert(now >= expires, 'Pool not yet expired');

            let remaining = self.pool_remaining_amount.read(pool_id);
            assert(remaining > 0, 'Nothing to withdraw');

            self.pool_remaining_amount.write(pool_id, 0);
            self.pool_is_active.write(pool_id, false);

            let strk = IERC20Dispatcher { contract_address: self.strk_token.read() };
            strk.transfer(creator, remaining);

            self.emit(PoolWithdrawn { pool_id, amount: remaining });
            remaining
        }

        // ─── Read Functions ───

        fn get_pool_count(self: @ContractState) -> u256 {
            self.pool_count.read()
        }

        fn get_pool_creator(self: @ContractState, pool_id: u256) -> ContractAddress {
            self.pool_creator.read(pool_id)
        }

        fn get_pool_total_amount(self: @ContractState, pool_id: u256) -> u256 {
            self.pool_total_amount.read(pool_id)
        }

        fn get_pool_remaining_amount(self: @ContractState, pool_id: u256) -> u256 {
            self.pool_remaining_amount.read(pool_id)
        }

        fn get_pool_total_drops(self: @ContractState, pool_id: u256) -> u32 {
            self.pool_total_drops.read(pool_id)
        }

        fn get_pool_claimed_drops(self: @ContractState, pool_id: u256) -> u32 {
            self.pool_claimed_drops.read(pool_id)
        }

        fn get_pool_min_reward(self: @ContractState, pool_id: u256) -> u256 {
            self.pool_min_reward.read(pool_id)
        }

        fn get_pool_max_reward(self: @ContractState, pool_id: u256) -> u256 {
            self.pool_max_reward.read(pool_id)
        }

        fn get_pool_is_active(self: @ContractState, pool_id: u256) -> bool {
            self.pool_is_active.read(pool_id)
        }

        fn get_pool_expires_at(self: @ContractState, pool_id: u256) -> u64 {
            self.pool_expires_at.read(pool_id)
        }

        fn is_qr_registered(self: @ContractState, pool_id: u256, qr_hash: felt252) -> bool {
            self.qr_registered.read((pool_id, qr_hash))
        }

        fn is_qr_claimed(self: @ContractState, pool_id: u256, qr_hash: felt252) -> bool {
            self.qr_claimed.read((pool_id, qr_hash))
        }

        fn get_reward_contract(self: @ContractState) -> ContractAddress {
            self.reward_contract.read()
        }
    }
}
