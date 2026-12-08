const assert = require("node:assert/strict");
const { ethers, network } = require("hardhat");

const NAP = 24 * 60 * 60;
const eth = (x) => ethers.parseEther(String(x));

async function idoUgras(mp) {
  await network.provider.send("evm_increaseTime", [mp]);
  await network.provider.send("evm_mine");
}

async function hibaval(promise, uzenet) {
  await assert.rejects(promise, (e) => {
    assert.match(e.message, new RegExp(uzenet));
    return true;
  });
}

describe("CampaignFactory + Campaign", function () {
  let factory, alkoto, a, b, c;

  beforeEach(async function () {
    [alkoto, a, b, c] = await ethers.getSigners();
    factory = await ethers.deployContract("CampaignFactory");
  });

  async function inditottKampany(cel = 2, merfold = [50, 50]) {
    await factory.connect(alkoto).kampanyHozzaadasa(eth(cel), 1, merfold);
    const id = (await factory.kampanyElemekSzama()) - 1n;
    await factory.connect(alkoto).kampanyElinditasa(id);
    const elem = await factory.kampanyElemek(id);
    const kampany = await ethers.getContractAt("Campaign", elem.kampany);
    const token = await ethers.getContractAt("TamogatoiToken", await kampany.token());
    return { id, kampany, token };
  }

  it("factory: hozzaadas, ellenorzes, torles, inditas, allapot", async function () {
    await hibaval(factory.kampanyHozzaadasa(eth(1), 1, [50, 40]), "100-nak");
    await factory.connect(alkoto).kampanyHozzaadasa(eth(1), 1, [100]);
    assert.equal(await factory.kampanyAllapota(0), 3n);
    await hibaval(factory.connect(a).kampanyElinditasa(0), "csak kampanykeszito");
    await factory.connect(alkoto).kampanyTorlese(0);
    assert.equal((await factory.osszesKampany()).length, 0);

    await inditottKampany();
    assert.equal(await factory.kampanyAllapota(1), 0n);
    await hibaval(factory.connect(alkoto).kampanyTorlese(1), "mar el van inditva");
  });

  it("szerepkorok: csak kampanykeszito hozhat letre, az alkoto nem tamogathatja a sajatjat", async function () {
    const SZEREP = await factory.KAMPANYKESZITO();
    assert.equal(await factory.hasRole(SZEREP, alkoto.address), true);
    assert.equal(await factory.hasRole(SZEREP, a.address), false);

    await hibaval(factory.connect(a).kampanyHozzaadasa(eth(1), 1, [100]), "csak kampanykeszito");
    await hibaval(factory.connect(a).grantRole(SZEREP, a.address), "AccessControlUnauthorizedAccount");

    await factory.connect(alkoto).grantRole(SZEREP, b.address);
    await factory.connect(b).kampanyHozzaadasa(eth(1), 1, [100]);
    await hibaval(factory.connect(alkoto).kampanyElinditasa(0), "csak az alkoto");
    await factory.connect(alkoto).revokeRole(SZEREP, b.address);
    await hibaval(factory.connect(b).kampanyElinditasa(0), "csak kampanykeszito");

    const { kampany } = await inditottKampany();
    await hibaval(kampany.connect(alkoto).tamogatas({ value: eth(1) }), "sajat kampanyat");
    await hibaval(alkoto.sendTransaction({ to: await kampany.getAddress(), value: eth(1) }), "sajat kampanyat");
    await kampany.connect(a).tamogatas({ value: eth(1) });
    assert.equal(await kampany.hozzajarulas(a.address), eth(1));
  });

  it("sikeres kampany: tamogatas, tokenigenyles, szavazas, kifizetes", async function () {
    const { kampany, token } = await inditottKampany(2, [50, 50]);
    await kampany.connect(a).tamogatas({ value: eth(1.5) });
    await a.sendTransaction({ to: await kampany.getAddress(), value: eth(0.5) });
    await kampany.connect(b).tamogatas({ value: eth(1) });
    assert.equal(await token.totalSupply(), 0n);

    await idoUgras(NAP);
    await kampany.gyujtesLezarasa();
    assert.equal(await kampany.allapot(), 1n);
    await kampany.connect(b).tokenIgenyles();
    assert.equal(await token.balanceOf(b), eth(1));

    for (let i = 0; i < 2; i++) {
      await kampany.connect(alkoto).bizonyitekBekuldese(ethers.id("bizonyitek" + i), "cid" + i);
      await kampany.connect(a).szavazas(true);
      await kampany.connect(b).szavazas(false);
      await idoUgras(3 * NAP);
      await kampany.szavazasLezarasa();
    }
    assert.equal(await kampany.allapot(), 3n);
    assert.equal(await factory.kampanyAllapota(0), 1n);

    const elotte = await ethers.provider.getBalance(alkoto);
    await kampany.connect(alkoto).kifizetes();
    assert.ok((await ethers.provider.getBalance(alkoto)) > elotte + eth(2.99));
  });

  it("visszautalas: csak kerelem utan, csak gyujtes alatt", async function () {
    const { kampany } = await inditottKampany();
    await kampany.connect(a).tamogatas({ value: eth(1) });
    await hibaval(kampany.connect(alkoto).visszautalas(a), "nem kert visszautalast");
    await kampany.connect(a).visszautalasKerese();
    await hibaval(kampany.connect(b).visszautalas(a), "csak az alkoto");

    const elotte = await ethers.provider.getBalance(a);
    await kampany.connect(alkoto).visszautalas(a);
    assert.equal(await ethers.provider.getBalance(a), elotte + eth(1));
    assert.equal(await kampany.hozzajarulas(a), 0n);
    assert.equal(await kampany.kiosztatlanTokenek(), 0n);
  });

  it("sikertelen gyujtes: mindenki visszakapja a teljes befizetest", async function () {
    const { kampany } = await inditottKampany(10);
    await kampany.connect(a).tamogatas({ value: eth(1) });
    await kampany.connect(b).tamogatas({ value: eth(3) });
    await idoUgras(NAP);
    await kampany.gyujtesLezarasa();
    assert.equal(await kampany.allapot(), 2n);
    assert.equal(await kampany.visszaigenyelhetoOsszeg(b), eth(3));

    const elotte = await ethers.provider.getBalance(kampany.getAddress());
    await kampany.connect(a).visszaigenyles();
    await kampany.connect(b).visszaigenyles();
    assert.equal(elotte, eth(4));
    assert.equal(await ethers.provider.getBalance(kampany.getAddress()), 0n);
  });

  it("elutasitott merfoldko: az alkoto megkapja az elfogadottat, a tobbi aranyosan visszajar", async function () {
    const { kampany } = await inditottKampany(2, [50, 50]);
    await kampany.connect(a).tamogatas({ value: eth(1) });
    await kampany.connect(b).tamogatas({ value: eth(3) });
    await idoUgras(NAP);
    await kampany.gyujtesLezarasa();

    await kampany.connect(alkoto).bizonyitekBekuldese(ethers.id("x"), "cid");
    await kampany.connect(b).szavazas(true);
    await idoUgras(3 * NAP);
    await kampany.szavazasLezarasa();

    await kampany.connect(alkoto).bizonyitekBekuldese(ethers.id("y"), "cid");
    await kampany.connect(b).szavazas(false);
    await idoUgras(3 * NAP);
    await kampany.szavazasLezarasa();
    assert.equal(await kampany.allapot(), 2n);

    assert.equal(await kampany.visszaigenyelhetoOsszeg(a), eth(0.5));
    await kampany.connect(a).visszaigenyles();
    await kampany.connect(b).visszaigenyles();
    await kampany.connect(alkoto).kifizetes();
    assert.equal(await ethers.provider.getBalance(kampany.getAddress()), 0n);
  });

  it("elhagyott kampany: a hatarido utan barki lezarhatja", async function () {
    const { kampany } = await inditottKampany(1, [100]);
    await kampany.connect(a).tamogatas({ value: eth(1) });
    await idoUgras(NAP);
    await kampany.gyujtesLezarasa();
    await hibaval(kampany.connect(c).elhagyottKampanyLezarasa(), "meg nem jart le");
    await idoUgras(30 * NAP);
    await kampany.connect(c).elhagyottKampanyLezarasa();
    assert.equal(await kampany.allapot(), 2n);
  });
});
