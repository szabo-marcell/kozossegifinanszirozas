"use strict";

const CFG = window.APP_CONFIG;
const E = window.ethers;

const KAMPANY_ALLAPOT = ["Gyűjtés", "Aktív", "Sikertelen", "Befejezett"];
const MERFOLDKO_ALLAPOT = ["Függőben", "Szavazás", "Elfogadva", "Elutasítva"];
const FACTORY_ALLAPOT = ["Elkezdett", "Befejezett", "Elbukott", "Érintetlen"];

const DEMO_FIOKOK = [
  { nev: "kampanykeszito", jelszo: "kampanykeszito", szerep: "kampanykeszito", kezdolap: "kampanyok.html" },
  { nev: "adakozo", jelszo: "adakozo", szerep: "adakozo", kezdolap: "lista.html" },
];

function tarolo(kulcs, ertek) {
  try {
    if (ertek === undefined) return localStorage.getItem(kulcs);
    if (ertek === null) localStorage.removeItem(kulcs);
    else localStorage.setItem(kulcs, ertek);
  } catch {
    return null;
  }
  return null;
}

function demoFiokok() {
  let fiokok = null;
  try { fiokok = JSON.parse(tarolo("demoFiokok")); } catch {}
  if (!Array.isArray(fiokok)) {
    fiokok = DEMO_FIOKOK;
    tarolo("demoFiokok", JSON.stringify(fiokok));
  }
  return fiokok;
}

function belepes(nev, jelszo) {
  const fiok = demoFiokok().find((f) => f.nev === nev && f.jelszo === jelszo);
  if (!fiok) return null;
  tarolo("felhasznalo", fiok.nev);
  return fiok;
}

function aktualisFelhasznalo() {
  const nev = tarolo("felhasznalo");
  return demoFiokok().find((f) => f.nev === nev) || null;
}

function kijelentkezes() {
  tarolo("felhasznalo", null);
  location.href = "index.html";
}

const App = {
  felhasznalo: null,
  olvaso: null,
  fiok: null,
  joHalozat: false,
  frissito: null,
  lancKampanykeszito: false,
  lancAdmin: false,
  szerepRendben: true,
};

const SZEREP_NEV = { kampanykeszito: "kampánykészítő", adakozo: "adakozó" };

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function eth(wei, tizedes = 4) {
  const [egesz, tort = ""] = E.formatEther(wei).split(".");
  const t = tort.slice(0, tizedes).replace(/0+$/, "");
  return t ? `${egesz}.${t}` : egesz;
}

function rovid(cim) {
  return cim ? `${cim.slice(0, 6)}…${cim.slice(-4)}` : "–";
}

function cimHtml(cim) {
  const te = App.fiok && cim.toLowerCase() === App.fiok.toLowerCase() ? " <strong>(te)</strong>" : "";
  return `<span class="hash" title="${esc(cim)}">${esc(rovid(cim))}</span>${te}`;
}

function datum(mp) {
  return new Date(Number(mp) * 1000).toLocaleString("hu-HU");
}

function hatralevo(mp) {
  mp = Number(mp);
  if (mp <= 0) return "lejárt";
  const nap = Math.floor(mp / 86400);
  const ora = Math.floor((mp % 86400) / 3600);
  const perc = Math.floor((mp % 3600) / 60);
  if (nap > 0) return `${nap} nap ${ora} óra`;
  if (ora > 0) return `${ora} óra ${perc} perc`;
  return `${Math.max(perc, 1)} perc`;
}

function szazalek(resz, egesz) {
  if (egesz === 0n) return 0;
  return Number((resz * 10000n) / egesz) / 100;
}

function haladas(resz, egesz, zold = false) {
  const p = Math.min(szazalek(resz, egesz), 100);
  return `<div class="halado${zold ? " zold" : ""}"><div style="width:${p}%"></div></div>`;
}

function bizonyitekLink(cid) {
  const s = String(cid).trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("ipfs://")) return "https://ipfs.io/ipfs/" + encodeURI(s.slice(7));
  return "https://ipfs.io/ipfs/" + encodeURIComponent(s);
}

function $(id) {
  return document.getElementById(id);
}

function lathato(id, igen) {
  $(id).classList.toggle("rejtett", !igen);
}

function ertesites(szoveg, tipus = "info") {
  let doboz = $("ertesitesek");
  if (!doboz) {
    doboz = document.createElement("div");
    doboz.id = "ertesitesek";
    document.body.appendChild(doboz);
  }
  const el = document.createElement("div");
  el.className = "ertesites " + tipus;
  doboz.appendChild(el);
  const api = {
    beallit(html, t = tipus) {
      el.className = "ertesites " + t;
      el.innerHTML = html;
      return api;
    },
    bezar(ms = 0) {
      setTimeout(() => el.remove(), ms);
    },
  };
  return api.beallit(szoveg);
}

function hibaUzenet(e) {
  if (e?.code === "ACTION_REJECTED" || e?.code === 4001 || e?.info?.error?.code === 4001) {
    return "a tranzakciót elutasítottad a MetaMaskban.";
  }
  if (e?.revert?.name === "AccessControlUnauthorizedAccount") {
    return "ehhez a művelethez admin jogosultság kell.";
  }
  const jeloltek = [
    e?.reason,
    e?.info?.error?.data?.message,
    e?.info?.error?.message,
    e?.error?.message,
    e?.data?.message,
    e?.shortMessage,
    e?.message,
  ].filter(Boolean);
  for (const s of jeloltek) {
    const m = /reason string '([^']*)'/.exec(s) || /reverted with reason "?([^"]*)"?/.exec(s);
    if (m) return m[1];
  }
  if (e?.reason) return e.reason;
  if (/insufficient funds/i.test(jeloltek.join(" "))) return "nincs elég ETH a fiókodon.";
  if (/nonce/i.test(jeloltek.join(" "))) {
    return "nonce-hiba. Ha újraindítottad a Hardhat-hálózatot, a MetaMaskban: Settings → Advanced → Clear activity tab data.";
  }
  return jeloltek[0] || String(e);
}

async function tranzakcio(cimke, fv) {
  const e = ertesites(`<strong>${esc(cimke)}</strong>: aláírásra vár a MetaMaskban…`);
  try {
    if (!App.szerepRendben) throw new Error(szerepHibaSzoveg());
    const alairo = await alairoKell();
    const tx = await fv(alairo);
    e.beallit(`<strong>${esc(cimke)}</strong>: bányászás alatt… <span class="hash">${esc(rovid(tx.hash))}</span>`);
    const nyugta = await tx.wait();
    const link = CFG.explorerUrl ? ` <a href="${esc(CFG.explorerUrl)}/tx/${esc(tx.hash)}" target="_blank" rel="noopener">explorer</a>` : "";
    e.beallit(`<strong>${esc(cimke)}</strong>: sikeres ✓ (blokk #${nyugta.blockNumber})${link}`, "siker").bezar(6000);
    await frissites();
    return nyugta;
  } catch (hiba) {
    console.error(hiba);
    e.beallit(`<strong>${esc(cimke)}</strong>: sikertelen – ${esc(hibaUzenet(hiba))}`, "hiba").bezar(12000);
    return null;
  }
}

const CHAIN_HEX = () => "0x" + CFG.chainId.toString(16);

async function halozatValtas() {
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN_HEX() }] });
  } catch (e) {
    if (e.code !== 4902) throw e;
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: CHAIN_HEX(),
        chainName: "Hardhat (helyi)",
        rpcUrls: [CFG.rpcUrl],
        nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
      }],
    });
  }
}

async function csatlakozas() {
  if (!window.ethereum) {
    ertesites("Nincs MetaMask telepítve. Telepítsd a böngészőbővítményt: metamask.io", "hiba").bezar(8000);
    return;
  }
  try {
    await window.ethereum.request({ method: "eth_requestAccounts" });
    location.reload();
  } catch (e) {
    ertesites("Csatlakozás sikertelen – " + esc(hibaUzenet(e)), "hiba").bezar(8000);
  }
}

async function alairoKell() {
  if (!window.ethereum) throw new Error("Nincs MetaMask telepítve.");
  if (!App.fiok) await window.ethereum.request({ method: "eth_requestAccounts" });
  if (!App.joHalozat) await halozatValtas();
  return new E.BrowserProvider(window.ethereum).getSigner();
}

async function tarcaAllapot() {
  if (!window.ethereum) return;
  const fiokok = await window.ethereum.request({ method: "eth_accounts" });
  App.fiok = fiokok[0] ? E.getAddress(fiokok[0]) : null;
  const chain = await window.ethereum.request({ method: "eth_chainId" });
  App.joHalozat = parseInt(chain, 16) === CFG.chainId;
  window.ethereum.on?.("accountsChanged", () => location.reload());
  window.ethereum.on?.("chainChanged", () => location.reload());
}

function tarcaHtml() {
  if (!window.ethereum) return `<span class="tarca">⚠ Nincs MetaMask</span>`;
  if (!App.fiok) return `<button class="kicsi" onclick="csatlakozas()">MetaMask csatlakoztatása</button>`;
  if (!App.joHalozat) {
    return `<span class="tarca">⚠ Rossz hálózat</span>
      <button class="kicsi" onclick="halozatValtas().catch(e=>ertesites(esc(hibaUzenet(e)),'hiba').bezar(8000))">Váltás a ${CFG.chainId} hálózatra</button>`;
  }
  return `<span class="tarca">🦊 <span class="hash" title="${esc(App.fiok)}">${esc(rovid(App.fiok))}</span></span>`;
}

const factory = () => new E.Contract(CFG.factoryCim, CFG.abi.factory, App.olvaso);
const kampanySz = (cim, runner = App.olvaso) => new E.Contract(cim, CFG.abi.campaign, runner);
const tokenSz = (cim) => new E.Contract(cim, CFG.abi.token, App.olvaso);

async function lancIdo() {
  return (await App.olvaso.getBlock("latest")).timestamp;
}

async function kampanyOsszegzes(cim) {
  const k = kampanySz(cim);
  const [allapot, celosszeg, lejarat, osszegyujtott, aktualis, merf, tulajdonos, kifizetheto, egyenleg, hatarido] =
    await Promise.all([
      k.allapot(), k.celosszeg(), k.lejarati_ido(), k.osszegyujtott(), k.aktualisMerfoldko(),
      k.osszesMerfoldko(), k.tulajdonosCim(), k.alkotonakKifizetheto(),
      App.olvaso.getBalance(cim), k.aktualisHatarido(),
    ]);
  const a = Number(allapot);
  return {
    cim,
    allapot: a,
    celosszeg,
    lejarat: Number(lejarat),
    gyujtott: a === 0 ? egyenleg : osszegyujtott,
    egyenleg,
    aktualis: Number(aktualis),
    merfoldkovek: merf.map((m) => ({
      szazalek: Number(m.szazalek),
      szavazasVege: Number(m.szavazasVege),
      allapot: Number(m.allapot),
      hash: m.bizonyitekHash,
      nem: m.szavazatok[0],
      igen: m.szavazatok[1],
    })),
    tulajdonos,
    kifizetheto,
    hatarido: Number(hatarido),
  };
}

function statusz(o, most) {
  if (!o) return { szoveg: "Érintetlen", osztaly: "" };
  if (o.allapot === 0) {
    return most >= o.lejarat ? { szoveg: "Lezárásra vár", osztaly: "lezarasra" } : { szoveg: "Gyűjtés", osztaly: "gyujtes" };
  }
  if (o.allapot === 1) {
    return o.merfoldkovek[o.aktualis].allapot === 1
      ? { szoveg: "Szavazás folyik", osztaly: "szavazas" }
      : { szoveg: "Aktív", osztaly: "aktiv" };
  }
  if (o.allapot === 2) return { szoveg: "Sikertelen", osztaly: "sikertelen" };
  return { szoveg: "Befejezett", osztaly: "befejezett" };
}

function cimkeHtml(s) {
  return `<span class="cimke ${s.osztaly}">${esc(s.szoveg)}</span>`;
}

async function esemenyek(cim) {
  const naplo = await kampanySz(cim).queryFilter("*", 0);
  return naplo.filter((e) => e.eventName).sort((x, y) => x.blockNumber - y.blockNumber || x.index - y.index);
}

function korSzavazatai(lista, index) {
  const bizonyitekok = lista.filter((e) => e.eventName === "BizonyitekBekuldve" && Number(e.args.merfoldko) === index);
  if (!bizonyitekok.length) return [];
  const utolso = bizonyitekok[bizonyitekok.length - 1];
  return lista.filter(
    (e) => e.eventName === "SzavazatLeadva" && Number(e.args.merfoldko) === index &&
      (e.blockNumber > utolso.blockNumber || (e.blockNumber === utolso.blockNumber && e.index > utolso.index))
  );
}

function adakozok(lista) {
  const m = new Map();
  for (const e of lista.filter((x) => x.eventName === "Tamogatas")) {
    m.set(e.args.tamogato, (m.get(e.args.tamogato) || 0n) + e.args.osszeg);
  }
  return m;
}

function fejlec(aktiv) {
  const f = App.felhasznalo;
  const linkek = f.szerep === "kampanykeszito"
    ? [["kampanyok.html", "Kampányaim"], ["profil.html", "Profilom"]]
    : [["lista.html", "Kampányok"]];
  const nav = linkek.map(([h, t]) => `<a href="${h}" class="${h === aktiv ? "aktiv" : ""}">${t}</a>`).join("");
  const fej = document.createElement("header");
  fej.className = "fejlec";
  fej.innerHTML = `
    <a class="logo" href="${f.kezdolap}">Mérföldkő</a>
    <nav class="nav">${nav}</nav>
    <div class="fejlec-jobb">
      <span id="tarcaHely">${tarcaHtml()}</span>
      <span class="halvany">Belépve: <strong>${esc(f.nev)}</strong></span>
      <button class="kicsi masodlagos" onclick="kijelentkezes()">Kijelentkezés / szerepváltás</button>
    </div>`;
  document.body.prepend(fej);
}

async function lancSzerepek() {
  App.lancKampanykeszito = false;
  App.lancAdmin = false;
  App.szerepRendben = true;
  if (!App.fiok) return;
  const f = factory();
  [App.lancKampanykeszito, App.lancAdmin] = await Promise.all([
    f.hasRole(await f.KAMPANYKESZITO(), App.fiok),
    f.hasRole(E.ZeroHash, App.fiok),
  ]);
  App.szerepRendben = (App.felhasznalo.szerep === "kampanykeszito") === App.lancKampanykeszito;
}

function szerepHibaSzoveg() {
  const lanc = App.lancKampanykeszito ? "kampanykeszito" : "adakozo";
  return `a kiválasztott MetaMask-fiók (${rovid(App.fiok)}) a láncon ${SZEREP_NEV[lanc]}, ` +
    `te viszont ${SZEREP_NEV[App.felhasznalo.szerep]}ként vagy belépve. ` +
    `Válts ${SZEREP_NEV[App.felhasznalo.szerep]} fiókra a MetaMaskban` +
    (App.felhasznalo.szerep === "kampanykeszito" ? ", vagy kérj kampánykészítő szerepet az admintól." : ".");
}

function szerepSav() {
  if (App.szerepRendben) return;
  const sav = document.createElement("div");
  sav.className = "figyelmeztetes szerepsav";
  sav.innerHTML = `⚠ <strong>Szerepeltérés:</strong> ${esc(szerepHibaSzoveg())} Amíg ez fennáll, a felület nem küld tranzakciót.`;
  document.querySelector("main")?.prepend(sav);
}

let frissitesFut = false;
async function frissites() {
  if (frissitesFut) return;
  frissitesFut = true;
  try {
    if (App.frissito) await App.frissito();
  } catch (e) {
    console.error(e);
  } finally {
    frissitesFut = false;
  }
}

async function oldalInditas({ szerep = null, aktiv = "", frissito }) {
  if (!CFG) {
    document.body.innerHTML = `<main><div class="kartya hibadoboz">
      Hiányzik a <code>frontend/config.js</code>. Indítsd el a helyi hálózatot (<code>npm run node</code>),
      majd telepítsd a szerződéseket (<code>npm run deploy</code>).</div></main>`;
    return false;
  }
  App.felhasznalo = aktualisFelhasznalo();
  if (!App.felhasznalo || (szerep && App.felhasznalo.szerep !== szerep)) {
    location.href = "index.html";
    return false;
  }
  App.olvaso = new E.JsonRpcProvider(CFG.rpcUrl, CFG.chainId, { staticNetwork: true });
  await tarcaAllapot();
  fejlec(aktiv);
  App.frissito = frissito;

  try {
    await App.olvaso.getBlockNumber();
  } catch {
    ertesites(`A hálózat nem érhető el (${esc(CFG.rpcUrl)}). Fut az <code>npm run node</code>?`, "hiba");
    return false;
  }
  try {
    await lancSzerepek();
  } catch (e) {
    console.error(e);
    ertesites("A szerepkörök lekérdezése sikertelen. Futtattad újra az <code>npm run deploy</code>-t a szerződésmódosítás után?", "hiba");
  }
  szerepSav();
  await frissites();
  App.olvaso.on("block", () => frissites());
  return true;
}
