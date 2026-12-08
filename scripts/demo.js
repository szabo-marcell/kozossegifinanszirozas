const fs = require("fs");
const path = require("path");
const vm = require("vm");
const hre = require("hardhat");
const { ethers, network } = hre;

const eth = (x) => ethers.parseEther(String(x));

function configBetoltes() {
  const kod = fs.readFileSync(path.join(__dirname, "..", "frontend", "config.js"), "utf8");
  const ctx = { window: {} };
  vm.runInNewContext(kod, ctx);
  return ctx.window.APP_CONFIG;
}

async function main() {
  const cfg = configBetoltes();
  const [alkoto, a, b, c] = await ethers.getSigners();
  const factory = await ethers.getContractAt("CampaignFactory", cfg.factoryCim, alkoto);

  async function uj(cel, napok, merf) {
    await (await factory.kampanyHozzaadasa(eth(cel), napok, merf)).wait();
    return (await factory.kampanyElemekSzama()) - 1n;
  }
  async function indit(id) {
    await (await factory.kampanyElinditasa(id)).wait();
    return ethers.getContractAt("Campaign", (await factory.kampanyElemek(id)).kampany);
  }

  const k0 = await indit(await uj(3, 1, [30, 40, 30]));
  await (await k0.connect(a).tamogatas({ value: eth(1.5) })).wait();
  await (await k0.connect(b).tamogatas({ value: eth(1) })).wait();
  await (await k0.connect(c).tamogatas({ value: eth(0.8) })).wait();
  await network.provider.send("evm_increaseTime", [86400]);
  await network.provider.send("evm_mine");
  await (await k0.gyujtesLezarasa()).wait();
  const cid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
  await (await k0.connect(alkoto).bizonyitekBekuldese(ethers.id(cid), cid)).wait();
  await (await k0.connect(a).szavazas(true)).wait();

  const k1 = await indit(await uj(5, 14, [50, 50]));
  await (await k1.connect(b).tamogatas({ value: eth(2) })).wait();
  await (await k1.connect(c).tamogatas({ value: eth(0.5) })).wait();
  await (await k1.connect(c).visszautalasKerese()).wait();

  await uj(1, 7, [100]);

  console.log("Demoadatok kesz: #0 szavazas folyik, #1 gyujtes (visszautalasi kerelemmel), #2 vazlat.");
  console.log("Kampanykeszito fiok:", alkoto.address);
  console.log("Adakozo fiokok:", a.address, b.address, c.address);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
