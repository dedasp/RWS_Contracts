const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RWS_NON_WHITELIST Token", function () {
  let admin, user, other, third;
  let token;

  const MAX_SUPPLY = ethers.parseEther("10000000"); // 10M

  beforeEach(async function () {
    [admin, user, other, third] = await ethers.getSigners();

    const RWS = await ethers.getContractFactory("RWS");
    token = await RWS.deploy(MAX_SUPPLY, admin.address);
    await token.waitForDeployment();
  });

  /* ------------------ Deployment & Roles ------------------ */

  it("sets roles correctly", async function () {
    expect(
      await token.hasRole(await token.DEFAULT_ADMIN_ROLE(), admin.address)
    ).to.be.true;

    expect(await token.hasRole(await token.ADMIN_ROLE(), admin.address)).to.be
      .true;

    expect(await token.hasRole(await token.MINTER_ROLE(), admin.address)).to.be
      .true;

    expect(await token.hasRole(await token.PAUSER_ROLE(), admin.address)).to.be
      .true;
  });

  it("sets max supply", async function () {
    expect(await token.MAX_SUPPLY()).to.equal(MAX_SUPPLY);
  });

  it("reverts when admin is zero address", async function () {
    const RWS = await ethers.getContractFactory("RWS");
    await expect(RWS.deploy(MAX_SUPPLY, ethers.ZeroAddress)).to.be.revertedWith(
      "RWS: admin is zero"
    );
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

  /* ------------------ Access Control ------------------ */

  it("non-admin cannot manage blacklist", async function () {
    await expect(
      token.connect(user).setBlacklist([user.address], true)
    ).to.be.reverted;
  });
});
