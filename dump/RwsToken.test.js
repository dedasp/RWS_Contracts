const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RWS Token", function () {
  let admin, user, other, third;
  let token;

  const MAX_SUPPLY = ethers.parseEther("10000000"); // 10M
  const THRESHOLD  = ethers.parseEther("1000000");  // 1M

  beforeEach(async function () {
    [admin, user, other, third] = await ethers.getSigners();

    const RWS = await ethers.getContractFactory("RWS");
    token = await RWS.deploy(MAX_SUPPLY, THRESHOLD, admin.address);
    await token.waitForDeployment();
  });

  /* ------------------ Deployment & Roles ------------------ */

  it("sets roles correctly", async function () {
    expect(await token.hasRole(await token.DEFAULT_ADMIN_ROLE(), admin.address)).to.be.true;
    expect(await token.hasRole(await token.ADMIN_ROLE(), admin.address)).to.be.true;
    expect(await token.hasRole(await token.MINTER_ROLE(), admin.address)).to.be.true;
    expect(await token.hasRole(await token.PAUSER_ROLE(), admin.address)).to.be.true;
  });

  it("sets max supply and whitelist threshold", async function () {
    expect(await token.MAX_SUPPLY()).to.equal(MAX_SUPPLY);
    expect(await token.whitelistThreshold()).to.equal(THRESHOLD);
  });

  /* ------------------ Minting ------------------ */

  it("admin can mint within cap", async function () {
    await token.mint(user.address, ethers.parseEther("100"));
    expect(await token.balanceOf(user.address)).to.equal(
      ethers.parseEther("100")
    );
  });

  it("reverts when cap exceeded", async function () {
    await expect(
      token.mint(user.address, MAX_SUPPLY + 1n)
    ).to.be.revertedWith("RWS: cap exceeded");
  });

  it("non-minter cannot mint", async function () {
    await expect(
      token.connect(user).mint(user.address, 1)
    ).to.be.reverted;
  });

  /* ------------------ Burn ------------------ */

  it("holder can burn own tokens", async function () {
    await token.mint(user.address, 1000);
    await token.connect(user).burn(400);

    expect(await token.balanceOf(user.address)).to.equal(600);
  });

  /* ------------------ Pause ------------------ */

  it("pauses and blocks transfers", async function () {
    await token.mint(user.address, 100);
    await token.pause();

    await expect(
      token.connect(user).transfer(other.address, 10)
    ).to.be.reverted;

    await token.unpause();
    await token.connect(user).transfer(other.address, 10);
  });

  it("only pauser can pause/unpause", async function () {
    await expect(token.connect(user).pause()).to.be.reverted;
    await expect(token.connect(user).unpause()).to.be.reverted;
  });

  /* ------------------ Blacklist ------------------ */

  it("blocks blacklisted sender", async function () {
    await token.mint(user.address, 100);
    await token.setBlacklist([user.address], true);

    await expect(
      token.connect(user).transfer(other.address, 1)
    ).to.be.revertedWith("RWS: sender blacklisted");
  });

  it("blocks blacklisted receiver", async function () {
    await token.setBlacklist([other.address], true);
    await token.mint(user.address, 10);

    await expect(
      token.connect(user).transfer(other.address, 1)
    ).to.be.revertedWith("RWS: receiver blacklisted");
  });

  it("bulk blacklist works", async function () {
    await token.setBlacklist(
      [user.address, other.address],
      true
    );

    expect(await token.blacklisted(user.address)).to.be.true;
    expect(await token.blacklisted(other.address)).to.be.true;
  });

  /* ------------------ Whitelist ------------------ */

  it("allows holding above threshold if whitelisted", async function () {
    await token.setWhitelist([user.address], true);
    await token.mint(user.address, THRESHOLD + 1n);

    expect(await token.balanceOf(user.address)).to.equal(THRESHOLD + 1n);
  });

  it("reverts when exceeding threshold without whitelist", async function () {
    await expect(
      token.mint(user.address, THRESHOLD + 1n)
    ).to.be.revertedWith("RWS: holder exceeds whitelist threshold");
  });

  it("bulk whitelist works", async function () {
    await token.setWhitelist(
      [user.address, other.address],
      true
    );

    expect(await token.whitelisted(user.address)).to.be.true;
    expect(await token.whitelisted(other.address)).to.be.true;
  });

  it("disables whitelist logic when threshold is zero", async function () {
    await token.setWhitelistThreshold(0);
    await token.mint(user.address, THRESHOLD * 2n);

    expect(await token.balanceOf(user.address)).to.equal(THRESHOLD * 2n);
  });

  /* ------------------ Access Control ------------------ */

  it("non-admin cannot manage blacklist or whitelist", async function () {
    await expect(
      token.connect(user).setBlacklist([user.address], true)
    ).to.be.reverted;

    await expect(
      token.connect(user).setWhitelist([user.address], true)
    ).to.be.reverted;

    await expect(
      token.connect(user).setWhitelistThreshold(1)
    ).to.be.reverted;
  });

   it("cannot transfer more than balance", async function () {
    await token.mint(user.address, 100);
    await expect(
      token.connect(user).transfer(other.address, 101)
    ).to.be.reverted;
  });

  it("minting emits TokensMinted event", async function () {
    await expect(token.mint(user.address, 50))
      .to.emit(token, "TokensMinted")
      .withArgs(user.address, 50);
  });

  it("setWhitelistThreshold emits event", async function () {
    await expect(token.setWhitelistThreshold(THRESHOLD * 2n))
      .to.emit(token, "WhitelistThresholdUpdated")
      .withArgs(THRESHOLD, THRESHOLD * 2n);
  });

  it("setBlacklist emits event", async function () {
    await expect(token.setBlacklist([user.address, other.address], true))
      .to.emit(token, "BlacklistUpdated")
      .withArgs([user.address, other.address], true);
  });

  it("setWhitelist emits event", async function () {
    await expect(token.setWhitelist([user.address, other.address], true))
      .to.emit(token, "WhitelistUpdated")
      .withArgs([user.address, other.address], true);
  });

  it("cannot mint exceeding MAX_SUPPLY exactly at boundary", async function () {
  await token.setWhitelist([user.address], true); // whitelist user
  await token.mint(user.address, MAX_SUPPLY - 1n);
  await expect(token.mint(user.address, 2n))
    .to.be.revertedWith("RWS: cap exceeded");
});


  it("transfer respects blacklist after pause/unpause", async function () {
    await token.mint(user.address, 100);
    await token.setBlacklist([other.address], true);

    await token.pause();
    await expect(token.connect(user).transfer(other.address, 1))
      .to.be.reverted;

    await token.unpause();
    await expect(token.connect(user).transfer(other.address, 1))
      .to.be.reverted;
  });

it("cannot transfer to address exceeding whitelist without whitelist", async function () {
  // Mint some tokens to 'other' just below the threshold
  await token.mint(other.address, THRESHOLD);

  // Mint some tokens to 'user' to transfer
  await token.mint(user.address, 10n);

  // other is NOT whitelisted
  await expect(
    token.connect(user).transfer(other.address, 1n) // now other balance = THRESHOLD + 1 -> exceeds
  ).to.be.revertedWith("RWS: holder exceeds whitelist threshold");
});

it("can transfer to address exceeding whitelist if whitelisted", async function () {
  // Whitelist the receiver
  await token.setWhitelist([other.address], true);

  // Mint slightly below threshold to user
  await token.mint(user.address, THRESHOLD);

  // Now transfer that exceeds threshold
  await token.connect(user).transfer(other.address, 10n); // other will exceed threshold

  expect(await token.balanceOf(other.address)).to.equal(10n);
});

  it("cannot burn more than balance", async function () {
    await token.mint(user.address, 50);
    await expect(token.connect(user).burn(51))
      .to.be.reverted;
  });

});
