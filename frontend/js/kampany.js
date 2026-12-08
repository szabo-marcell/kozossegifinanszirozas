"use strict";

const ID = new URLSearchParams(location.search).get("id");
let K = null;
const blokkIdok = new Map();

const ir = (fv) => (alairo) => fv(kampanySz(K.cim, alairo));

async function blokkIdo(n) {
  if (!blokkIdok.has(n)) blokkIdok.set(n, (await App.olvaso.getBlock(n)).timestamp);
  return blokkIdok.get(n);
}

function hiba(szoveg) {
  $("nincsKampany").textContent = szoveg;
  lathato("nincsKampany", true);
  lathato("tartalom", false);
}

function ethBe(mezo) {
  try {
    const v = E.parseEther($(mezo).value.trim());
    return v > 0n ? v : null;
  } catch {
    return null;
  }
}

$("gyujtesLezarasGomb").onclick = () => tranzakcio("Gyűjtés lezárása", ir((k) => k.gyujtesLezarasa()));
$("szavazasLezarasGomb").onclick = () => tranzakcio("Szavazás lezárása", ir((k) => k.szavazasLezarasa()));
$("elhagyottGomb").onclick = () => tranzakcio("Kampány bukásának kimondása", ir((k) => k.elhagyottKampanyLezarasa()));

$("tamogatasOsszeg").oninput = () => {
  const v = ethBe("tamogatasOsszeg");
  $("tokenElonezet").textContent = v
    ? `Ezért ${eth(v)} MTT támogatói tokent kapsz (1 ETH = 1 MTT), a sikeres gyűjtés után igényelheted.`
    : "1 ETH = 1 MTT támogatói token (sikeres gyűjtés után igényelhető).";
};
$("tamogatasGomb").onclick = async () => {
  const v = ethBe("tamogatasOsszeg");
  if (!v) {
    ertesites("Adj meg egy nullánál nagyobb összeget ETH-ban.", "hiba").bezar(5000);
    return;
  }
  if (await tranzakcio(`Adakozás (${eth(v)} ETH)`, ir((k) => k.tamogatas({ value: v })))) {
    $("tamogatasOsszeg").value = "";
    $("tamogatasOsszeg").oninput();
  }
};
$("kerelemGomb").onclick = () => tranzakcio("Visszautalás kérése", ir((k) => k.visszautalasKerese()));
$("tokenGomb").onclick = () => tranzakcio("Token igénylése", ir((k) => k.tokenIgenyles()));
$("igenGomb").onclick = () => tranzakcio("Szavazás: igen", ir((k) => k.szavazas(true)));
$("nemGomb").onclick = () => tranzakcio("Szavazás: nem", ir((k) => k.szavazas(false)));
$("visszaigenylesGomb").onclick = () => tranzakcio("Visszaigénylés", ir((k) => k.visszaigenyles()));
$("kifizetesGomb").onclick = () => tranzakcio("Részlet felvétele", ir((k) => k.kifizetes()));

$("kerelmekTabla").onclick = (ev) => {
  const cim = ev.target.dataset?.cim;
  if (cim) tranzakcio(`Visszautalás: ${rovid(cim)}`, ir((k) => k.visszautalas(cim)));
};

async function bizonyitekHash() {
  const fajl = $("fajlMezo").files[0];
  if (fajl) return E.keccak256(new Uint8Array(await fajl.arrayBuffer()));
  const cid = $("cidMezo").value.trim();
  return cid ? E.id(cid) : null;
}
const hashFrissites = async () => ($("hashElonezet").textContent = (await bizonyitekHash()) || "–");
$("cidMezo").oninput = hashFrissites;
$("fajlMezo").onchange = hashFrissites;
$("bizonyitekGomb").onclick = async () => {
  const cid = $("cidMezo").value.trim();
  if (!cid) {
    ertesites("Add meg a bizonyíték IPFS-linkjét vagy CID-jét (a támogatók ezen nézik meg).", "hiba").bezar(6000);
    return;
  }
  const hash = await bizonyitekHash();
  if (await tranzakcio("Bizonyíték beküldése", ir((k) => k.bizonyitekBekuldese(hash, cid)))) {
    $("cidMezo").value = "";
    $("fajlMezo").value = "";
    hashFrissites();
  }
};

function esemenySzoveg(e) {
  const a = e.args;
  const m = (i) => `${Number(i) + 1}. mérföldkő`;
  switch (e.eventName) {
    case "Tamogatas": return `${cimHtml(a.tamogato)} adakozott: <strong>${eth(a.osszeg)} ETH</strong>`;
    case "VisszautalasKerve": return `${cimHtml(a.tamogato)} visszautalást kért (${eth(a.osszeg)} ETH)`;
    case "Visszautalva": return `Az alkotó visszautalt ${eth(a.osszeg)} ETH-t: ${cimHtml(a.tamogato)}`;
    case "GyujtesLezarva":
      return a.sikeres
        ? `✅ A gyűjtés sikeres: ${eth(a.osszegyujtott)} ETH gyűlt össze`
        : `❌ A gyűjtés nem érte el a célt (${eth(a.osszegyujtott)} ETH)`;
    case "TokenKiosztva": return `${cimHtml(a.tamogato)} igényelt ${eth(a.mennyiseg)} MTT tokent`;
    case "BizonyitekBekuldve":
      return `📄 Bizonyíték: ${m(a.merfoldko)} – <a href="${esc(bizonyitekLink(a.ipfsCid))}" target="_blank" rel="noopener noreferrer">megnyitás</a>`;
    case "SzavazatLeadva":
      return `${cimHtml(a.szavazo)} ${a.igen ? "👍 IGEN" : "👎 NEM"} (${eth(a.suly)} MTT) – ${m(a.merfoldko)}`;
    case "SzavazasLezarva":
      if (!a.kvorumMegvan) return `🗳 ${m(a.merfoldko)}: nem volt meg a kvórum, új szavazás kell`;
      return `🗳 ${m(a.merfoldko)}: ${a.elfogadva ? "elfogadva" : "elutasítva"} (igen ${eth(a.igen)} / nem ${eth(a.nem)})`;
    case "ReszletFelszabaditva": return `💰 ${eth(a.osszeg)} ETH felszabadult az alkotónak (${m(a.merfoldko)})`;
    case "AlkotoKifizetes": return `Az alkotó felvett ${eth(a.osszeg)} ETH-t`;
    case "Visszaterites": return `${cimHtml(a.tamogato)} visszaigényelt ${eth(a.osszeg)} ETH-t`;
    case "KampanySikertelen": return `❌ A kampány sikertelen: ${esc(a.ok)}`;
    case "KampanyBefejezve": return `🎉 A kampány sikeresen befejeződött`;
    default: return esc(e.eventName);
  }
}

function osszefoglalo(o, most, tokenCim) {
  $("cim").textContent = `Kampány #${ID}`;
  $("statusz").innerHTML = cimkeHtml(statusz(o, most));
  $("haladasHely").innerHTML = `
    ${haladas(o.gyujtott, o.celosszeg, o.gyujtott >= o.celosszeg)}
    <strong>${eth(o.gyujtott)}</strong> / ${eth(o.celosszeg)} ETH
    <span class="halvany">(${szazalek(o.gyujtott, o.celosszeg)}%)</span>`;
  const lejarat = o.allapot === 0 && most < o.lejarat ? ` – még ${hatralevo(o.lejarat - most)}` : "";
  $("adatok").innerHTML = `
    <dt>Alkotó</dt><dd>${cimHtml(o.tulajdonos)}</dd>
    <dt>Gyűjtési határidő</dt><dd>${datum(o.lejarat)}${lejarat}</dd>
    <dt>A szerződésben</dt><dd>${eth(o.egyenleg)} ETH</dd>
    <dt>Szerződés</dt><dd class="hash">${esc(o.cim)}</dd>
    <dt>Token (MTT)</dt><dd class="hash">${esc(tokenCim)}</dd>`;
}

function lezarasok(o, most) {
  const m = o.merfoldkovek[o.aktualis];
  const gy = o.allapot === 0 && most >= o.lejarat;
  const sz = o.allapot === 1 && m.allapot === 1 && most >= m.szavazasVege;
  const el = o.allapot === 1 && m.allapot === 0 && most >= o.hatarido;
  lathato("gyujtesLezarasGomb", gy);
  lathato("szavazasLezarasGomb", sz);
  lathato("elhagyottGomb", el);
  lathato("lezarasok", gy || sz || el);
}

async function adakozoPanel(o, most, szavazasAzon) {
  const m = o.merfoldkovek[o.aktualis];
  const enAlkoto = App.fiok && App.fiok.toLowerCase() === o.tulajdonos.toLowerCase();
  lathato("alkotoMegjegyzes", !!enAlkoto);

  const dobozok = ["tamogatasDoboz", "kerelemKuldesDoboz", "tokenDoboz", "szavazasDoboz", "visszaigenylesDoboz"];
  if (!App.fiok) {
    $("sajatAdatok").innerHTML = `<dt>MetaMask</dt><dd>Csatlakoztasd a MetaMaskot (jobb felül) az adakozáshoz.</dd>`;
    dobozok.forEach((d) => lathato(d, false));
    return;
  }

  const k = kampanySz(o.cim);
  const tok = tokenSz(await k.token());
  const [hozz, egyenleg, kerelem, utolso, visszajar] = await Promise.all([
    k.hozzajarulas(App.fiok), tok.balanceOf(App.fiok), k.visszautalasKerelem(App.fiok),
    k.utolsoSzavazas(App.fiok), k.visszaigenyelhetoOsszeg(App.fiok),
  ]);
  $("sajatAdatok").innerHTML = `
    <dt>Befizetésed (még nem token)</dt><dd>${eth(hozz)} ETH</dd>
    <dt>Tokenjeid</dt><dd>${eth(egyenleg)} MTT</dd>`;

  const gyujtesTart = o.allapot === 0 && most < o.lejarat;
  lathato("tamogatasDoboz", gyujtesTart && !enAlkoto && App.szerepRendben);

  lathato("kerelemKuldesDoboz", gyujtesTart && (hozz > 0n || kerelem));
  lathato("kerelemGomb", !kerelem);
  lathato("kerelemAllapot", kerelem);
  $("kerelemAllapot").textContent = "✔ Kérelem elküldve – az alkotó döntésére vár.";

  lathato("tokenDoboz", (o.allapot === 1 || o.allapot === 3) && hozz > 0n);
  $("tokenSzoveg").textContent = `${eth(hozz)} MTT tokent igényelhetsz. Szavazáskor automatikusan is megkapod.`;

  const szavazas = o.allapot === 1 && m.allapot === 1;
  lathato("szavazasDoboz", szavazas);
  if (szavazas) {
    let ok = "";
    if (most >= m.szavazasVege) ok = "A szavazási ablak lezárult – fent bárki lezárhatja a szavazást.";
    else if (enAlkoto) ok = "Az alkotó nem szavazhat.";
    else if (utolso === szavazasAzon) ok = "✔ Már szavaztál ebben a körben.";
    else if (egyenleg + hozz === 0n) ok = "Nincs szavazati jogod, mert nem adakoztál ebben a kampányban.";
    $("szavazasInfo").innerHTML = ok ||
      `A ${o.aktualis + 1}. mérföldkőről szavazol. Szavazati súlyod: <strong>${eth(egyenleg + hozz)} MTT</strong>.
       Szavazás vége: ${datum(m.szavazasVege)} (még ${hatralevo(m.szavazasVege - most)}).`;
    $("igenGomb").disabled = $("nemGomb").disabled = !!ok;
  }

  lathato("visszaigenylesDoboz", o.allapot === 2 && egyenleg + hozz > 0n);
  $("visszaigenylesSzoveg").innerHTML =
    `A kampány sikertelen. Visszajár neked: <strong>${eth(visszajar)} ETH</strong> (a tokenjeid elégnek).`;
}

async function alkotoPanel(o, most, naplo) {
  const enAlkoto = App.fiok && App.fiok.toLowerCase() === o.tulajdonos.toLowerCase();
  lathato("nemSajat", !enAlkoto);
  lathato("alkotoMuveletek", !!enAlkoto);
  if (!enAlkoto) return;

  const k = kampanySz(o.cim);

  const kerok = [...new Set(naplo.filter((e) => e.eventName === "VisszautalasKerve").map((e) => e.args.tamogato))];
  const nyitott = [];
  for (const c of kerok) {
    if (await k.visszautalasKerelem(c)) nyitott.push([c, await k.hozzajarulas(c)]);
  }
  const lehet = o.allapot === 0;
  $("kerelmekTabla").innerHTML = nyitott.map(([c, osszeg]) => `<tr>
      <td>${cimHtml(c)}</td><td>${eth(osszeg)} ETH</td>
      <td><button class="kicsi" data-cim="${esc(c)}" ${lehet ? "" : "disabled"}>Visszautalás</button></td>
    </tr>`).join("");
  lathato("nincsKerelem", nyitott.length === 0);

  const m = o.merfoldkovek[o.aktualis];
  const bekuldheto = o.allapot === 1 && m.allapot === 0 && most < o.hatarido;
  lathato("bizonyitekDoboz", bekuldheto);
  if (bekuldheto) {
    $("bizonyitekMerfoldko").textContent = o.aktualis + 1;
    const kvorumHiany = naplo.some(
      (e) => e.eventName === "SzavazasLezarva" && Number(e.args.merfoldko) === o.aktualis && !e.args.kvorumMegvan
    );
    $("bizonyitekHatarido").innerHTML =
      (kvorumHiany ? "<strong>Az előző szavazáson nem volt meg a kvórum, küldd be újra.</strong> " : "") +
      `Végső határidő: ${datum(o.hatarido)} (még ${hatralevo(o.hatarido - most)}). ` +
      "Ha addig nem küldesz be bizonyítékot, bárki kimondhatja a kampány bukását.";
  }

  $("kifizetesSzoveg").innerHTML = o.kifizetheto > 0n
    ? `Felvehető: <strong>${eth(o.kifizetheto)} ETH</strong>`
    : "Jelenleg nincs felvehető összeg. Egy részlet a mérföldkő elfogadása után szabadul fel.";
  $("kifizetesGomb").disabled = o.kifizetheto === 0n;
}

function idovonal(o, most, naplo, osszesSuly) {
  $("idovonal").innerHTML = o.merfoldkovek.map((m, i) => {
    let osztaly = "";
    if (m.allapot === 2) osztaly = "kesz";
    else if (m.allapot === 3 || (o.allapot === 2 && i === o.aktualis)) osztaly = "bukott";
    else if (o.allapot === 1 && i === o.aktualis) osztaly = "folyamatban";

    const osszeg = o.allapot === 0
      ? `≈ ${eth((o.celosszeg * BigInt(m.szazalek)) / 100n)} ETH (a célösszegből)`
      : `${eth((o.gyujtott * BigInt(m.szazalek)) / 100n)} ETH`;

    let allapotSzoveg = MERFOLDKO_ALLAPOT[m.allapot];
    if (o.allapot === 2 && i === o.aktualis && m.allapot === 0) allapotSzoveg = "Megszakadt";
    if (o.allapot === 1 && i === o.aktualis && m.allapot === 0) allapotSzoveg = "Függőben – bizonyítékra vár";
    if (o.allapot === 1 && i > o.aktualis) allapotSzoveg = "Hátralévő";

    const biz = naplo.filter((e) => e.eventName === "BizonyitekBekuldve" && Number(e.args.merfoldko) === i).pop();
    const bizHtml = biz
      ? `<div class="halvany">Bizonyíték: <a href="${esc(bizonyitekLink(biz.args.ipfsCid))}" target="_blank" rel="noopener noreferrer">${esc(biz.args.ipfsCid)}</a><br>
         Hash: <span class="hash">${esc(biz.args.bizonyitekHash)}</span></div>`
      : "";

    let szavazasHtml = "";
    if (m.allapot === 1) {
      const reszvetel = szazalek(m.igen + m.nem, osszesSuly);
      const vege = most < m.szavazasVege ? `még ${hatralevo(m.szavazasVege - most)}` : "lejárt, lezárásra vár";
      szavazasHtml = `<div>👍 Igen: <strong>${eth(m.igen)}</strong> · 👎 Nem: <strong>${eth(m.nem)}</strong> MTT
        <span class="halvany">(szavazás vége: ${vege})</span></div>
        <div class="halvany">Részvétel: ${reszvetel}% / kvórum: 20%</div>
        ${haladas(m.igen + m.nem, (osszesSuly * 20n) / 100n, reszvetel >= 20)}`;
    } else if (m.allapot === 2 || m.allapot === 3) {
      szavazasHtml = `<div class="halvany">Eredmény: igen ${eth(m.igen)} / nem ${eth(m.nem)} MTT</div>`;
    }

    return `<li class="${osztaly}">
      <strong>${i + 1}. mérföldkő – ${m.szazalek}%</strong> <span class="halvany">(${osszeg})</span>
      <div>${esc(allapotSzoveg)}</div>${bizHtml}${szavazasHtml}
    </li>`;
  }).join("");
}

function tablak(o, naplo) {
  const lista = adakozok(naplo);
  const megjegyzes = (c) => {
    const van = (nev) => naplo.some((e) => e.eventName === nev && e.args.tamogato === c);
    if (van("Visszautalva")) return "visszautalva";
    if (van("Visszaterites")) return "visszaigényelte";
    if (van("VisszautalasKerve")) return "visszautalást kért";
    return "";
  };
  $("adakozokTabla").innerHTML = lista.size
    ? [...lista].map(([c, osszeg]) => `<tr><td>${cimHtml(c)}</td><td>${eth(osszeg)} ETH</td><td class="halvany">${megjegyzes(c)}</td></tr>`).join("")
    : `<tr><td colspan="3" class="halvany">Még senki nem adakozott.</td></tr>`;

  const kor = korSzavazatai(naplo, o.aktualis);
  $("szavazokTabla").innerHTML = kor.length
    ? kor.map((e) => `<tr><td>${cimHtml(e.args.szavazo)}</td><td>${e.args.igen ? "👍 igen" : "👎 nem"}</td><td>${eth(e.args.suly)}</td></tr>`).join("")
    : `<tr><td colspan="3" class="halvany">Ebben a körben még nincs szavazat.</td></tr>`;
}

async function elozmenyek(naplo) {
  const sorok = await Promise.all(
    naplo.slice().reverse().map(async (e) => `<li>${esemenySzoveg(e)}
      <div class="ido">#${e.blockNumber} · ${datum(await blokkIdo(e.blockNumber))}</div></li>`)
  );
  $("elozmenyek").innerHTML = sorok.join("") || `<li class="halvany">Még nincs esemény.</li>`;
}

async function frissit() {
  if (!K) {
    if (!ID || !/^\d+$/.test(ID)) return hiba("Hiányzik vagy hibás a kampány azonosítója.");
    const f = factory();
    if (BigInt(ID) >= (await f.kampanyElemekSzama())) return hiba("Nincs ilyen kampány.");
    const elem = await f.kampanyElemek(ID);
    if (elem.alkoto === E.ZeroAddress) return hiba("Ez a kampány törölve lett.");
    if (elem.kampany === E.ZeroAddress) return hiba("Ez a kampány még nincs elindítva (érintetlen vázlat).");
    K = { cim: elem.kampany };
    document.title = `Mérföldkő – Kampány #${ID}`;
    lathato("tartalom", true);
    lathato("adakozoPanel", App.felhasznalo.szerep === "adakozo");
    lathato("alkotoPanel", App.felhasznalo.szerep === "kampanykeszito");
  }

  const most = await lancIdo();
  const o = await kampanyOsszegzes(K.cim);
  const k = kampanySz(K.cim);
  const tokenCim = await k.token();
  const [osszesToken, kiosztatlan, szavazasAzon, naplo] = await Promise.all([
    tokenSz(tokenCim).totalSupply(), k.kiosztatlanTokenek(), k.szavazasAzonosito(), esemenyek(K.cim),
  ]);

  osszefoglalo(o, most, tokenCim);
  lezarasok(o, most);
  if (App.felhasznalo.szerep === "adakozo") await adakozoPanel(o, most, szavazasAzon);
  else await alkotoPanel(o, most, naplo);
  idovonal(o, most, naplo, osszesToken + kiosztatlan);
  tablak(o, naplo);
  await elozmenyek(naplo);
}

oldalInditas({ aktiv: "", frissito: frissit });
