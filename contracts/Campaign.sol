// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract TamogatoiToken is ERC20, Ownable {
    bool public atruhazhato;

    constructor() ERC20("Kampanymerfoldko Tamogatoi Token", "MTT") Ownable(msg.sender) {}

    function mint(address cim, uint256 mennyiseg) external onlyOwner {
        _mint(cim, mennyiseg);
    }

    function burn(address cim, uint256 mennyiseg) external onlyOwner {
        _burn(cim, mennyiseg);
    }

    function atruhazhatovaTesz() external onlyOwner {
        atruhazhato = true;
    }

    function _update(address from, address to, uint256 value) internal override {
        require(
            from == address(0) || to == address(0) || atruhazhato,
            "a token a kampany vegeig nem ruhazhato at!"
        );
        super._update(from, to, value);
    }
}

contract Campaign is ReentrancyGuard {

    enum Allapot {
        Gyujtes,
        Aktiv,
        Sikertelen,
        Befejezett
    }

    enum MerfoldkoAllapot {
        Fuggoben,
        Szavazas,
        Elfogadva,
        Elutasitva
    }

    struct Merfoldko {
        uint8 szazalek;
        uint40 szavazasVege;
        MerfoldkoAllapot allapot;
        bytes32 bizonyitekHash;
        uint256[2] szavazatok;
    }

    uint40 public constant SZAVAZASI_IDO = 3 days;
    uint40 public constant MERFOLDKO_HATARIDO = 30 days;
    uint256 public constant KVORUM_SZAZALEK = 20;
    uint256 public constant MAX_MERFOLDKO = 10;

    address public immutable tulajdonosCim;
    uint256 public immutable celosszeg;
    uint40 public immutable lejarati_ido;
    TamogatoiToken public immutable token;

    Merfoldko[] public merfoldkovek;

    Allapot public allapot;
    uint256 public aktualisMerfoldko;
    uint40 public aktualisMerfoldkoKezdete;

    uint256 public osszegyujtott;
    uint256 public felszabaditottOsszesen;
    uint256 public alkotonakKifizetheto;

    mapping(address => uint256) public hozzajarulas;
    uint256 public kiosztatlanTokenek;

    mapping(address => bool) public visszautalasKerelem;

    mapping(address => uint256) public utolsoSzavazas;
    uint256 public szavazasAzonosito;

    event Tamogatas(address indexed tamogato, uint256 osszeg);
    event TokenKiosztva(address indexed tamogato, uint256 mennyiseg);
    event GyujtesLezarva(bool sikeres, uint256 osszegyujtott);
    event BizonyitekBekuldve(uint256 indexed merfoldko, bytes32 bizonyitekHash, string ipfsCid, uint40 szavazasVege);
    event SzavazatLeadva(uint256 indexed merfoldko, address indexed szavazo, bool igen, uint256 suly);
    event SzavazasLezarva(uint256 indexed merfoldko, bool kvorumMegvan, bool elfogadva, uint256 igen, uint256 nem);
    event ReszletFelszabaditva(uint256 indexed merfoldko, uint256 osszeg);
    event AlkotoKifizetes(address indexed alkoto, uint256 osszeg);
    event Visszaterites(address indexed tamogato, uint256 resz, uint256 osszeg);
    event VisszautalasKerve(address indexed tamogato, uint256 osszeg);
    event Visszautalva(address indexed tamogato, uint256 osszeg);
    event KampanySikertelen(string ok);
    event KampanyBefejezve();

    modifier onlyCreator() {
        require(msg.sender == tulajdonosCim, "csak az alkoto hivhatja!");
        _;
    }

    modifier csakAllapot(Allapot elvart) {
        require(allapot == elvart, "a kampany nem megfelelo allapotban van!");
        _;
    }

    modifier duringFunding() {
        require(allapot == Allapot.Gyujtes, "a gyujtes mar lezarult!");
        require(block.timestamp < lejarati_ido, "a gyujtesi hatarido lejart!");
        _;
    }

    modifier afterDeadline() {
        require(block.timestamp >= lejarati_ido, "a gyujtesi hatarido meg nem jart le!");
        _;
    }

    modifier duringVoting() {
        require(allapot == Allapot.Aktiv, "a kampany nem aktiv!");
        Merfoldko storage m = merfoldkovek[aktualisMerfoldko];
        require(m.allapot == MerfoldkoAllapot.Szavazas, "nincs folyamatban szavazas!");
        require(block.timestamp < m.szavazasVege, "a szavazasi ablak lezarult!");
        _;
    }

    constructor(address cim, uint256 osszeg, uint8 napok, uint8[] memory merfold) {
        require(cim != address(0), "az alkoto cime nem lehet nulla!");
        require(osszeg > 0, "a celosszegnek nagyobbnak kell lennie nullanal!");
        require(napok > 0, "a lejarati datum es a mostani datum kozott kell lennie napnak!");
        require(merfold.length > 0, "a merfoldkovek szazalekos listajanak tartalmaznia kell elemet!");
        require(merfold.length <= MAX_MERFOLDKO, "legfeljebb 10 merfoldko adhato meg!");

        uint256 osszesSzazalek;
        for (uint256 i = 0; i < merfold.length; i++) {
            require(merfold[i] > 0, "a merfoldko szazaleka nem lehet nulla!");
            osszesSzazalek += merfold[i];
            merfoldkovek.push().szazalek = merfold[i];
        }
        require(osszesSzazalek == 100, "a szazalekok osszegenek 100-nak kell lennie!");

        tulajdonosCim = cim;
        celosszeg = osszeg;

        lejarati_ido = uint40(block.timestamp + uint256(napok) * 1 days);
        token = new TamogatoiToken();
    }

    function tamogatas() public payable duringFunding {
        require(msg.value > 0, "a tamogatas osszege nem lehet nulla!");
        require(msg.sender != tulajdonosCim, "az alkoto nem tamogathatja a sajat kampanyat!");
        hozzajarulas[msg.sender] += msg.value;
        kiosztatlanTokenek += msg.value;
        emit Tamogatas(msg.sender, msg.value);
    }

    receive() external payable {
        tamogatas();
    }

    function visszautalasKerese() external duringFunding {
        require(hozzajarulas[msg.sender] > 0, "nincs befizetesed ebben a kampanyban!");
        require(!visszautalasKerelem[msg.sender], "mar kerted a visszautalast!");
        visszautalasKerelem[msg.sender] = true;
        emit VisszautalasKerve(msg.sender, hozzajarulas[msg.sender]);
    }

    function visszautalas(address tamogato)
        external
        onlyCreator
        csakAllapot(Allapot.Gyujtes)
        nonReentrant
    {
        require(visszautalasKerelem[tamogato], "ez a tamogato nem kert visszautalast!");
        uint256 osszeg = hozzajarulas[tamogato];
        require(osszeg > 0, "nincs visszautalhato osszeg!");

        visszautalasKerelem[tamogato] = false;
        hozzajarulas[tamogato] = 0;
        kiosztatlanTokenek -= osszeg;

        (bool ok, ) = payable(tamogato).call{value: osszeg}("");
        require(ok, "a visszautalas sikertelen!");
        emit Visszautalva(tamogato, osszeg);
    }

    function gyujtesLezarasa() external csakAllapot(Allapot.Gyujtes) afterDeadline {
        osszegyujtott = address(this).balance;
        bool sikeres = osszegyujtott >= celosszeg;
        emit GyujtesLezarva(sikeres, osszegyujtott);
        if (sikeres) {
            allapot = Allapot.Aktiv;
            aktualisMerfoldkoKezdete = uint40(block.timestamp);
        } else {
            _bukas("a celosszeg nem gyult ossze");
        }
    }

    function tokenIgenyles() external {
        require(_tokenKiosztas(msg.sender) > 0, "nincs igenyelheto tokened!");
    }

    function _tokenKiosztas(address cim) private returns (uint256 mennyiseg) {
        require(
            allapot == Allapot.Aktiv || allapot == Allapot.Befejezett,
            "token csak sikeres gyujtes utan igenyelheto!"
        );
        mennyiseg = hozzajarulas[cim];
        if (mennyiseg == 0) return 0;

        hozzajarulas[cim] = 0;
        kiosztatlanTokenek -= mennyiseg;
        token.mint(cim, mennyiseg);
        emit TokenKiosztva(cim, mennyiseg);
    }

    function _reszesedes(address cim) private view returns (uint256) {
        return token.balanceOf(cim) + hozzajarulas[cim];
    }

    function _osszesReszesedes() private view returns (uint256) {
        return token.totalSupply() + kiosztatlanTokenek;
    }

    function aktualisHatarido() public view returns (uint40) {
        return aktualisMerfoldkoKezdete + MERFOLDKO_HATARIDO;
    }

    function bizonyitekBekuldese(bytes32 bizonyitekHash, string calldata ipfsCid)
        external
        onlyCreator
        csakAllapot(Allapot.Aktiv)
    {
        Merfoldko storage m = merfoldkovek[aktualisMerfoldko];
        require(m.allapot == MerfoldkoAllapot.Fuggoben, "mar folyik szavazas errol a merfoldkorol!");
        require(block.timestamp < aktualisHatarido(), "a merfoldko vegso hatarideje lejart!");
        require(bizonyitekHash != bytes32(0), "a bizonyitek hash-e nem lehet ures!");

        m.bizonyitekHash = bizonyitekHash;
        m.allapot = MerfoldkoAllapot.Szavazas;
        m.szavazasVege = uint40(block.timestamp) + SZAVAZASI_IDO;
        delete m.szavazatok;
        szavazasAzonosito++;

        emit BizonyitekBekuldve(aktualisMerfoldko, bizonyitekHash, ipfsCid, m.szavazasVege);
    }

    function szavazas(bool igen) external duringVoting {
        require(msg.sender != tulajdonosCim, "az alkoto nem szavazhat!");
        require(utolsoSzavazas[msg.sender] != szavazasAzonosito, "mar szavaztal!");
        _tokenKiosztas(msg.sender);
        uint256 suly = token.balanceOf(msg.sender);
        require(suly > 0, "nincs szavazati jogod (tokened)!");

        utolsoSzavazas[msg.sender] = szavazasAzonosito;
        merfoldkovek[aktualisMerfoldko].szavazatok[igen ? 1 : 0] += suly;
        emit SzavazatLeadva(aktualisMerfoldko, msg.sender, igen, suly);
    }

    function szavazasLezarasa() external csakAllapot(Allapot.Aktiv) {
        uint256 index = aktualisMerfoldko;
        Merfoldko storage m = merfoldkovek[index];
        require(m.allapot == MerfoldkoAllapot.Szavazas, "nincs folyamatban szavazas!");
        require(block.timestamp >= m.szavazasVege, "a szavazasi ablak meg nyitva van!");

        uint256 nem = m.szavazatok[0];
        uint256 igen = m.szavazatok[1];
        bool kvorumMegvan = (igen + nem) * 100 >= _osszesReszesedes() * KVORUM_SZAZALEK;
        bool elfogadva = kvorumMegvan && igen > nem;
        emit SzavazasLezarva(index, kvorumMegvan, elfogadva, igen, nem);

        if (!kvorumMegvan) {
            m.allapot = MerfoldkoAllapot.Fuggoben;
        } else if (!elfogadva) {
            m.allapot = MerfoldkoAllapot.Elutasitva;
            _bukas("a tamogatok elutasitottak a merfoldkovet");
        } else {
            m.allapot = MerfoldkoAllapot.Elfogadva;

            uint256 reszlet = (osszegyujtott * m.szazalek) / 100;
            felszabaditottOsszesen += reszlet;
            alkotonakKifizetheto += reszlet;
            emit ReszletFelszabaditva(index, reszlet);

            if (index == merfoldkovek.length - 1) {
                allapot = Allapot.Befejezett;
                token.atruhazhatovaTesz();
                emit KampanyBefejezve();
            } else {
                aktualisMerfoldko = index + 1;
                aktualisMerfoldkoKezdete = uint40(block.timestamp);
            }
        }
    }

    function elhagyottKampanyLezarasa() external csakAllapot(Allapot.Aktiv) {
        require(
            merfoldkovek[aktualisMerfoldko].allapot == MerfoldkoAllapot.Fuggoben,
            "szavazas folyik, elobb azt kell lezarni!"
        );
        require(block.timestamp >= aktualisHatarido(), "a merfoldko hatarideje meg nem jart le!");
        _bukas("az alkoto nem teljesitette a merfoldkovet hataridore");
    }

    function kifizetes() external onlyCreator nonReentrant {
        uint256 osszeg = alkotonakKifizetheto;
        require(osszeg > 0, "nincs felveheto osszeg!");
        alkotonakKifizetheto = 0;
        (bool ok, ) = payable(tulajdonosCim).call{value: osszeg}("");
        require(ok, "a kifizetes sikertelen!");
        emit AlkotoKifizetes(tulajdonosCim, osszeg);
    }

    function visszaigenyles() external csakAllapot(Allapot.Sikertelen) nonReentrant {
        uint256 tokenek = token.balanceOf(msg.sender);
        uint256 kiosztatlan = hozzajarulas[msg.sender];
        uint256 resz = tokenek + kiosztatlan;
        require(resz > 0, "nincs visszaigenyelheto reszesedesed!");

        uint256 osszeg = _visszajaro(resz);

        if (tokenek > 0) token.burn(msg.sender, tokenek);
        hozzajarulas[msg.sender] = 0;
        kiosztatlanTokenek -= kiosztatlan;

        (bool ok, ) = payable(msg.sender).call{value: osszeg}("");
        require(ok, "a visszaterites sikertelen!");
        emit Visszaterites(msg.sender, resz, osszeg);
    }

    function visszaigenyelhetoOsszeg(address cim) external view returns (uint256) {
        if (allapot != Allapot.Sikertelen) return 0;
        uint256 resz = _reszesedes(cim);
        if (resz == 0) return 0;
        return _visszajaro(resz);
    }

    function _visszajaro(uint256 resz) private view returns (uint256) {
        uint256 keszlet = address(this).balance - alkotonakKifizetheto;
        return (keszlet * resz) / _osszesReszesedes();
    }

    function _bukas(string memory ok) private {
        allapot = Allapot.Sikertelen;
        emit KampanySikertelen(ok);
    }

    function szavazasAllasa(uint256 index) external view returns (uint256 igen, uint256 nem) {
        Merfoldko storage m = merfoldkovek[index];
        return (m.szavazatok[1], m.szavazatok[0]);
    }

    function merfoldkovekSzama() external view returns (uint256) {
        return merfoldkovek.length;
    }

    function osszesMerfoldko() external view returns (Merfoldko[] memory) {
        return merfoldkovek;
    }

    function hatralevoGyujtesiIdo() external view returns (uint256) {
        return block.timestamp >= lejarati_ido ? 0 : lejarati_ido - block.timestamp;
    }
}
