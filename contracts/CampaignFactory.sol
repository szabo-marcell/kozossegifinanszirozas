// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "./Campaign.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

contract CampaignFactory is AccessControl {
    enum KampanyAllapot {
        Elkezdett,
        Befejezett,
        Elbukott,
        Erintetlen
    }

    struct KampanyElem {
        uint256 id;
        address alkoto;
        Campaign kampany;
        uint256 celosszeg;
        uint8 napok;
        uint8[] merfoldkovek;
    }

    uint256 public constant MAX_MERFOLDKO = 10;
    bytes32 public constant KAMPANYKESZITO = keccak256("KAMPANYKESZITO");

    KampanyElem[] public kampanyElemek;

    event KampanyHozzaadva(uint256 indexed id, address indexed alkoto);
    event KampanyTorolve(uint256 indexed id);
    event KampanyElinditva(uint256 indexed id, address indexed alkoto, address kampany);

    modifier csakKampanykeszito() {
        require(hasRole(KAMPANYKESZITO, msg.sender), "csak kampanykeszito szerepu fiok hozhat letre kampanyt!");
        _;
    }

    modifier csakAlkoto(uint256 id) {
        require(id < kampanyElemek.length, "nincs ilyen kampanyelem!");
        require(kampanyElemek[id].alkoto == msg.sender, "csak az alkoto hivhatja!");
        _;
    }

    modifier csakErintetlen(uint256 id) {
        require(address(kampanyElemek[id].kampany) == address(0), "a kampany mar el van inditva!");
        _;
    }

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(KAMPANYKESZITO, msg.sender);
    }

    function kampanyHozzaadasa(uint256 celosszeg, uint8 napok, uint8[] calldata merfoldkovek)
        external
        csakKampanykeszito
        returns (uint256 id)
    {
        require(celosszeg > 0, "a celosszegnek nagyobbnak kell lennie nullanal!");
        require(napok > 0, "a lejarati datum es a mostani datum kozott kell lennie napnak!");
        require(merfoldkovek.length > 0, "a merfoldkovek szazalekos listajanak tartalmaznia kell elemet!");
        require(merfoldkovek.length <= MAX_MERFOLDKO, "legfeljebb 10 merfoldko adhato meg!");

        uint256 osszesSzazalek;
        for (uint256 i = 0; i < merfoldkovek.length; i++) {
            require(merfoldkovek[i] > 0, "a merfoldko szazaleka nem lehet nulla!");
            osszesSzazalek += merfoldkovek[i];
        }
        require(osszesSzazalek == 100, "a szazalekok osszegenek 100-nak kell lennie!");

        id = kampanyElemek.length;
        KampanyElem storage elem = kampanyElemek.push();
        elem.id = id;
        elem.alkoto = msg.sender;
        elem.celosszeg = celosszeg;
        elem.napok = napok;
        elem.merfoldkovek = merfoldkovek;
        emit KampanyHozzaadva(id, msg.sender);
    }

    function kampanyTorlese(uint256 id) external csakAlkoto(id) csakErintetlen(id) {
        delete kampanyElemek[id];
        emit KampanyTorolve(id);
    }

    function kampanyElinditasa(uint256 id)
        external
        csakKampanykeszito
        csakAlkoto(id)
        csakErintetlen(id)
        returns (Campaign kampany)
    {
        KampanyElem storage elem = kampanyElemek[id];
        kampany = new Campaign(msg.sender, elem.celosszeg, elem.napok, elem.merfoldkovek);
        elem.kampany = kampany;
        emit KampanyElinditva(id, msg.sender, address(kampany));
    }

    function kampanyAllapota(uint256 id) public view returns (KampanyAllapot) {
        require(id < kampanyElemek.length && kampanyElemek[id].alkoto != address(0), "nincs ilyen kampanyelem!");
        Campaign kampany = kampanyElemek[id].kampany;
        if (address(kampany) == address(0)) return KampanyAllapot.Erintetlen;

        Campaign.Allapot a = kampany.allapot();
        if (a == Campaign.Allapot.Befejezett) return KampanyAllapot.Befejezett;
        if (a == Campaign.Allapot.Sikertelen) return KampanyAllapot.Elbukott;
        return KampanyAllapot.Elkezdett;
    }

    function kampanyElemekSzama() external view returns (uint256) {
        return kampanyElemek.length;
    }

    function osszesKampany() external view returns (KampanyElem[] memory lista) {
        uint256 db;
        for (uint256 i = 0; i < kampanyElemek.length; i++) {
            if (kampanyElemek[i].alkoto != address(0)) db++;
        }
        lista = new KampanyElem[](db);
        uint256 j;
        for (uint256 i = 0; i < kampanyElemek.length; i++) {
            if (kampanyElemek[i].alkoto != address(0)) lista[j++] = kampanyElemek[i];
        }
        return lista;
    }
}
