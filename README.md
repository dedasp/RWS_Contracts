# Real World Services Token

**RWS – Real World Services Token**

A Solidity ERC20 token with advanced controls and custom logic.

## Features

- **Access Control:** Role-based permissions (Admin, Minter, Pauser).  
- **Minting Control:** Controlled minting via specific roles.  
- **Burning:** Token holders can burn their own tokens.  
- **Blacklist Wallets:** Freeze funds of specific addresses.  
- **Pausable:** Ability to pause/unpause all transfers.  
- **Supply Cap:** Maximum token supply enforced.  
- **Non-Upgradable:** Immutable contract logic.  
- **Whitelist:** Custom whitelist logic for holders above threshold.  
- **Threshold Logic:** Holders over 1M tokens must be whitelisted.  

## Quick Commands

```bash
# See Hardhat commands
npx hardhat help

# Run all tests
npx hardhat test

# Generate coverage report
npx hardhat coverage

# Run tests with gas reporting
REPORT_GAS=true npx hardhat test
