# Mérföldkő – közösségi finanszírozás szakaszos pénzfelszabadítással

## Mappaszerkezet

| Hely | Tartalom |
|---|---|
| `contracts/` | `Campaign.sol` (kampány + támogatói token), `CampaignFactory.sol` |
| `test/` | Hardhat-tesztek (`npm test`) |
| `scripts/deploy.js` | telepítés; a címet és az ABI-t a `frontend/config.js`-be írja |
| `scripts/demo.js` | demóadatok a helyi hálózatra |
| `scripts/serve.js` | egyszerű szerver a felülethez |
| `frontend/` | a webes felület (HTML + JavaScript + ethers.js) |

## Futtatás

Első alkalommal: `npm install`

Utána három terminálban:

```bash
npm run node       # 1. terminál: helyi Hardhat-hálózat (futva kell hagyni)
npm run deploy     # 2. terminál: szerződések telepítése
npm run demo       #    (nem kötelező) demóadatok
npm run frontend   # 3. terminál: felület -> http://localhost:5173
```

A Hardhat-hálózat minden újraindításkor üresen indul, ezért utána újra kell futtatni a `deploy`-t (és a `demo`-t).

## MetaMask beállítása

1. Hálózat hozzáadása: RPC `http://127.0.0.1:8545`, Chain ID `31337`, pénznem `ETH`.
   (A felület is felajánlja a váltást, ha rossz hálózaton vagy.)
2. Fiókok importálása: az `npm run node` kiírja a 20 tesztfiók privát kulcsát.
   A demóban a **0. fiók** a kampánykészítő, az **1–3. fiók** az adakozók.
   Ezek a kulcsok nyilvánosak, valódi hálózaton soha ne használd őket!
3. Ha újraindítottad a hálózatot, és „nonce” hibát kapsz: MetaMask → Beállítások →
   Speciális → *Tevékenység- és nonce-adatok törlése*.

## Belépés (demó)

| Felhasználónév | Jelszó | Mit lát |
|---|---|---|
| `kampanykeszito` | `kampanykeszito` | Kampányaim (rendezett lista), Profilom, a kampányok saját oldala |
| `adakozo` | `adakozo` | Kampánylista, kampányoldal: adakozás, szavazás, token, visszaigénylés |

A bejelentkezés csak a böngésző localStorage-ában él, valódi védelmet nem ad. A tranzakciókat
mindig a MetaMaskban kiválasztott fiók írja alá.

## Szerepkörök a láncon

A valódi jogosultságot a `CampaignFactory` tárolja (OpenZeppelin `AccessControl`):

- **Admin** (`DEFAULT_ADMIN_ROLE`): a telepítő fiók (a 0. fiók). Szerepet adhat és vehet el,
  a felületen a *Profilom → Szerepkörök kezelése* kártyán.
- **Kampánykészítő** (`KAMPANYKESZITO`): csak ilyen fiók hozhat létre és indíthat el kampányt.
  Telepítéskor a 0. fiók kapja meg.
- **Adakozó**: minden más fiók. Bármelyik kampányt támogathatja, kampányt nem hozhat létre.
- Az alkotó a saját kampányát nem támogathatja (`Campaign.tamogatas`, a `receive()`-en át sem).

A felület összeveti a belépési szerepet a kiválasztott fiók láncon tárolt szerepével. Ha nem
egyeznek, figyelmeztetést mutat, és nem küld tranzakciót.
