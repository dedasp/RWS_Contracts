// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Pausable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

contract RWS is ERC20, ERC20Burnable, ERC20Pausable, AccessControl {
    bytes32 public constant ADMIN_ROLE  = keccak256("ADMIN_ROLE");
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    uint256 public immutable MAX_SUPPLY;

    mapping(address => bool) public blacklisted;

    /* ------------------ Events ------------------ */

    event TokensMinted(address indexed to, uint256 amount);
    event BlacklistUpdated(address[] accounts, bool status);

    constructor(
        uint256 maxSupply_,
        address admin
    ) ERC20("Real World Services", "RWS") {
        require(admin != address(0), "RWS: admin is zero");
        MAX_SUPPLY = maxSupply_;

        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(ADMIN_ROLE, admin);
        _grantRole(MINTER_ROLE, admin);
        _grantRole(PAUSER_ROLE, admin);
    }

    /* ------------------ Admin Controls ------------------ */

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    function mint(address to, uint256 amount)
        external
        onlyRole(MINTER_ROLE)
    {
        require(totalSupply() + amount <= MAX_SUPPLY, "RWS: cap exceeded");
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    /* ------------------ Blacklist ------------------ */

    function setBlacklist(address[] calldata accounts, bool status)
        external
        onlyRole(ADMIN_ROLE)
    {
        for (uint256 i = 0; i < accounts.length; i++) {
            blacklisted[accounts[i]] = status;
        }
        emit BlacklistUpdated(accounts, status);
    }

    /* ------------------ Internal Hooks ------------------ */

    function _update(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20, ERC20Pausable) {
        if (from != address(0)) {
            require(!blacklisted[from], "RWS: sender blacklisted");
        }
        if (to != address(0)) {
            require(!blacklisted[to], "RWS: receiver blacklisted");
        }

        super._update(from, to, amount);
    }
}
