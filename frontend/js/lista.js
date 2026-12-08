"use strict";

$("szuro").addEventListener("change", () => frissites());
$("racs").addEventListener("click", (ev) => {
  const kartya = ev.target.closest("[data-id]");
  if (kartya) location.href = `kampany.html?id=${kartya.dataset.id}`;
});

function kartyaHtml(k, o, s, most) {
  let ido = "";
  if (o.allapot === 0) {
    ido = most < o.lejarat ? `Hátralévő idő: ${hatralevo(o.lejarat - most)}` : "A gyűjtés lejárt, lezárásra vár";
  } else if (o.allapot === 1) {
    const m = o.merfoldkovek[o.aktualis];
    ido = `Mérföldkő ${o.aktualis + 1}/${o.merfoldkovek.length}`;
    if (m.allapot === 1) ido += ` · szavazás még ${hatralevo(m.szavazasVege - most)}`;
  } else if (o.allapot === 2) {
    ido = "Visszaigényelhető a megmaradt pénz";
  } else {
    ido = "Minden mérföldkő teljesült";
  }
  return `<div class="kartya" data-id="${k.id}">
    <div class="sor"><strong>Kampány #${k.id}</strong>${cimkeHtml(s)}</div>
    <div class="halvany">Alkotó: ${cimHtml(k.alkoto)}</div>
    ${haladas(o.gyujtott, o.celosszeg, o.gyujtott >= o.celosszeg)}
    <div><strong>${eth(o.gyujtott)}</strong> / ${eth(o.celosszeg)} ETH
      <span class="halvany">(${szazalek(o.gyujtott, o.celosszeg)}%)</span></div>
    <div class="halvany">${ido}</div>
  </div>`;
}

async function frissit() {
  const most = await lancIdo();
  const inditott = Array.from(await factory().osszesKampany()).filter((k) => k.kampany !== E.ZeroAddress);
  const szuro = $("szuro").value;
  const kartyak = [];
  for (const k of inditott.reverse()) {
    const o = await kampanyOsszegzes(k.kampany);
    const s = statusz(o, most);
    if (!szuro || s.szoveg === szuro) kartyak.push(kartyaHtml(k, o, s, most));
  }
  $("racs").innerHTML = kartyak.join("");
  lathato("ures", kartyak.length === 0);
}

oldalInditas({ szerep: "adakozo", aktiv: "lista.html", frissito: frissit });
