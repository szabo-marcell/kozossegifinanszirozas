"use strict";

let jelszoLatszik = false;
$("jelszoGomb").addEventListener("click", () => {
  jelszoLatszik = !jelszoLatszik;
  $("pJelszo").textContent = jelszoLatszik ? App.felhasznalo.jelszo : "••••••••";
  $("jelszoGomb").textContent = jelszoLatszik ? "Elrejt" : "Mutat";
});

$("szerepForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const nyers = $("szerepCim").value.trim();
  if (!E.isAddress(nyers)) {
    ertesites("Érvénytelen fiókcím.", "hiba").bezar(5000);
    return;
  }
  const cim = E.getAddress(nyers);
  const ad = ev.submitter?.dataset.muvelet !== "elvesz";
  const szerep = await factory().KAMPANYKESZITO();
  const nyugta = await tranzakcio(
    ad ? `Kampánykészítő szerep: ${rovid(cim)}` : `Szerep elvétele: ${rovid(cim)}`,
    (a) => (ad ? factory().connect(a).grantRole(szerep, cim) : factory().connect(a).revokeRole(szerep, cim))
  );
  if (nyugta) $("szerepCim").value = "";
});

async function kampanykeszitok() {
  const f = factory();
  const szerep = await f.KAMPANYKESZITO();
  const naplo = await f.queryFilter(f.filters.RoleGranted(szerep), 0);
  const cimek = [...new Set(naplo.map((e) => e.args.account))];
  const aktiv = await Promise.all(cimek.map((c) => f.hasRole(szerep, c)));
  return cimek.filter((_, i) => aktiv[i]);
}

async function adminPanel() {
  lathato("adminPanel", App.lancAdmin);
  if (!App.lancAdmin) return;
  const lista = await kampanykeszitok();
  $("keszitoLista").innerHTML = lista.map((c) => `<li>${cimHtml(c)} <span class="hash halvany">${esc(c)}</span></li>`).join("");
}

async function sor(k, most) {
  if (k.kampany === E.ZeroAddress) {
    return `<tr>
      <td>#${k.id}</td><td>${cimkeHtml(statusz(null, most))}</td>
      <td>– / ${eth(k.celosszeg)} ETH</td><td>–</td><td>–</td><td>–</td><td>–</td><td>–</td>
      <td><a href="kampanyok.html">Elindítás…</a></td></tr>`;
  }
  const o = await kampanyOsszegzes(k.kampany);
  const naplo = await esemenyek(k.kampany);
  const adakozoLista = adakozok(naplo);

  const kerok = [...new Set(naplo.filter((e) => e.eventName === "VisszautalasKerve").map((e) => e.args.tamogato))];
  const kamp = kampanySz(k.kampany);
  const nyitott = (await Promise.all(kerok.map((c) => kamp.visszautalasKerelem(c)))).filter(Boolean).length;

  const n = o.merfoldkovek.length;
  let merf = "–";
  let szavazatok = "–";
  if (o.allapot === 1) {
    const m = o.merfoldkovek[o.aktualis];
    merf = `${o.aktualis + 1}/${n} (${MERFOLDKO_ALLAPOT[m.allapot]})`;
    if (m.allapot === 1) {
      const kor = korSzavazatai(naplo, o.aktualis);
      szavazatok = `${kor.length} fő · igen ${eth(m.igen)} / nem ${eth(m.nem)} MTT`;
    }
  } else if (o.allapot === 3) {
    merf = `${n}/${n} kész`;
  } else if (o.allapot === 2) {
    merf = `elakadt: ${o.aktualis + 1}/${n}`;
  }

  return `<tr>
    <td>#${k.id}</td>
    <td>${cimkeHtml(statusz(o, most))}</td>
    <td>${eth(o.gyujtott)} / ${eth(o.celosszeg)} ETH${haladas(o.gyujtott, o.celosszeg)}</td>
    <td>${merf}</td>
    <td>${adakozoLista.size} fő</td>
    <td>${szavazatok}</td>
    <td>${nyitott ? `<strong style="color:var(--figyel)">${nyitott} nyitott</strong>` : "–"}</td>
    <td>${o.kifizetheto > 0n ? `<strong>${eth(o.kifizetheto)} ETH</strong>` : "–"}</td>
    <td><a class="gomb kicsi masodlagos" href="kampany.html?id=${k.id}">Kampány oldala</a></td>
  </tr>`;
}

async function frissit() {
  $("pNev").textContent = App.felhasznalo.nev;
  $("pFiok").innerHTML = App.fiok ? `<span class="hash">${esc(App.fiok)}</span>` : "nincs csatlakoztatva";
  lathato("nincsTarca", !App.fiok);
  if (!App.fiok) {
    $("tabla").innerHTML = "";
    lathato("adminPanel", false);
    return;
  }
  await adminPanel();
  const most = await lancIdo();
  const sajat = (await factory().osszesKampany()).filter(
    (k) => k.alkoto.toLowerCase() === App.fiok.toLowerCase()
  );
  lathato("ures", sajat.length === 0);
  $("tabla").innerHTML = (await Promise.all(sajat.map((k) => sor(k, most)))).join("");
}

oldalInditas({ szerep: "kampanykeszito", aktiv: "profil.html", frissito: frissit });
