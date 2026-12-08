const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const factory = await hre.ethers.deployContract("CampaignFactory");
  await factory.waitForDeployment();
  const cim = await factory.getAddress();
  const { chainId } = await hre.ethers.provider.getNetwork();

  const abi = (nev) => hre.artifacts.readArtifactSync(nev).abi;
  const config = {
    factoryCim: cim,
    chainId: Number(chainId),
    rpcUrl: "http://127.0.0.1:8545",
    abi: {
      factory: abi("CampaignFactory"),
      campaign: abi("Campaign"),
      token: abi("TamogatoiToken"),
    },
  };

  const frontend = path.join(__dirname, "..", "frontend");
  fs.writeFileSync(
    path.join(frontend, "config.js"),
    "window.APP_CONFIG = " +
      JSON.stringify(config, null, 2) + ";\n"
  );

  fs.mkdirSync(path.join(frontend, "vendor"), { recursive: true });
  fs.copyFileSync(
    path.join(__dirname, "..", "node_modules", "ethers", "dist", "ethers.umd.min.js"),
    path.join(frontend, "vendor", "ethers.umd.min.js")
  );

  console.log("CampaignFactory telepitve:", cim, "(chainId " + chainId + ")");
  console.log("frontend/config.js frissitve.");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
