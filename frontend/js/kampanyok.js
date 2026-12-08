"use strict";

const MAX_MERFOLDKO = 10;

function merfoldkoSor(ertek = "") {
  const sor = document.createElement("div");
  sor.className = "merfoldko-sor";
  sor.innerHTML = `
    <span class="sorszam"></span>
    <input type="number" min="1" max="100" step="1" value="${esc(ertek)}" required> %
    <button type="button" class="kicsi masodlagos torol" title="Mérföldkő törlése">✕</button>`;
  $("merfoldkoSorok").appendChild(sor);
  urlapEllenorzes();
}

function szazalekok() {
  return [...document.querySelectorAll("#merfoldkoSorok input")].map((i) => Number(i.value));
}

function urlapEllenorzes() {
  const sorok = [...document.querySelectorAll("#merfoldkoSorok .merfoldko-sor")];
  sorok.forEach((s, i) => {
    s.querySelector(".sorszam").textContent = `${i + 1}.`;
    s.querySelector(".torol").disabled = sorok.length === 1;
  });
  $("ujMerfoldko").disabled = sorok.length >= MAX_MERFOLDKO;

  const lista = szazalekok();
  const osszeg = lista.reduce((a, b) => a + b, 0);
  const egeszek = lista.every((p) => Number.isInteger(p) && p > 0);
  const jo = osszeg === 100 && egeszek;
  $("szazalekOsszeg").innerHTML = jo
    ? `Összesen: <strong>100%</strong> ✓`
    : `<span style="color:var(--hiba)">Összesen: <strong>${osszeg}%</strong> – pontosan 100% kell, pozitív egész számokkal</span>`;
  $("hozzaadGomb").disabled = !jo || !App.szerepRendben;
}

$("ujMerfoldko").addEventListener("click", () => merfoldkoSor());
$("merfoldkoSorok").addEventListener("input", urlapEllenorzes);
$("merfoldkoSorok").addEventListener("click", (ev) => {
  if (ev.target.classList.contains("torol")) {
    ev.target.closest(".merfoldko-sor").remove();
    urlapEllenorzes();
  }
});
[30, 40, 30].forEach((p) => merfoldkoSor(p));

$("ujForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  let cel;
  try {
    cel = E.parseEther($("cel").value.trim());
  } catch {
    ertesites("Érvénytelen célösszeg.", "hiba").bezar(5000);
    return;
  }
  if (cel <= 0n) {
    ertesites("A célösszegnek nagyobbnak kell lennie nullánál.", "hiba").bezar(5000);
    return;
  }
  const napok = Number($("napok").value);
  if (!Number.isInteger(napok) || napok < 1 || napok > 255) {
    ertesites("A gyűjtési idő 1 és 255 nap között lehet.", "hiba").bezar(5000);
    return;
  }
  const nyugta = await tranzakcio("Kampány hozzáadása", (alairo) =>
    factory().connect(alairo).kampanyHozzaadasa(cel, napok, szazalekok())
  );
  if (nyugta) $("cel").value = "";
});

$("lista").addEventListener("click", async (ev) => {
  const gomb = ev.target.closest("button[data-muvelet]");
  if (!gomb) return;
  const id = BigInt(gomb.dataset.id);
  if (gomb.dataset.muvelet === "inditas") {
    await tranzakcio(`Kampány #${id} elindítása`, (a) => factory().connect(a).kampanyElinditasa(id));
  } else if (gomb.dataset.muvelet === "torles") {
    if (!confirm(`Biztosan törlöd a(z) #${id} kampányt?`)) return;
    await tranzakcio(`Kampány #${id} törlése`, (a) => factory().connect(a).kampanyTorlese(id));
  }
});

async function frissit() {
  urlapEllenorzes();
  lathato("nincsTarca", !App.fiok);
  if (!App.fiok) {
    $("lista").innerHTML = "";
    return;
  }
  const most = await lancIdo();
  const sajat = (await factory().osszesKampany()).filter(
    (k) => k.alkoto.toLowerCase() === App.fiok.toLowerCase()
  );
  lathato("ures", sajat.length === 0);

  const elemek = await Promise.all(
    sajat.map(async (k) => {
      const inditva = k.kampany !== E.ZeroAddress;
      const o = inditva ? await kampanyOsszegzes(k.kampany) : null;
      const s = statusz(o, most);
      const merf = k.merfoldkovek.map((p) => `${p}%`).join(" / ");
      const gombok = inditva
        ? `<a class="gomb masodlagos kicsi" href="kampany.html?id=${k.id}">Megnyitás</a>`
        : `<button class="kicsi siker" data-muvelet="inditas" data-id="${k.id}" ${App.szerepRendben ? "" : "disabled"}>Elindítás</button>
           <button class="kicsi veszely" data-muvelet="torles" data-id="${k.id}">Törlés</button>`;
      const reszlet = o
        ? `Gyűjtve: ${eth(o.gyujtott)} / ${eth(o.celosszeg)} ETH · Mérföldkő: ${Math.min(o.aktualis + 1, o.merfoldkovek.length)}/${o.merfoldkovek.length}`
        : `Cél: ${eth(k.celosszeg)} ETH · Gyűjtési idő: ${k.napok} nap`;
      return `<li>
        <div class="sor">
          <div>
            <strong>Kampány #${k.id}</strong> ${cimkeHtml(s)}
            <div class="halvany">${reszlet}</div>
            <div class="halvany">Mérföldkövek: ${merf}</div>
          </div>
          <div class="gombok">${gombok}</div>
        </div>
      </li>`;
    })
  );
  $("lista").innerHTML = elemek.join("");
}

oldalInditas({ szerep: "kampanykeszito", aktiv: "kampanyok.html", frissito: frissit });
