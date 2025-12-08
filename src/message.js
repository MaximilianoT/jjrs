"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.playerMessage = exports.sendMessage = void 0;
const index_1 = require("../index");
const rank_1 = require("./rank");
// Get color for each rank
const getRankColor = (rank) => {
    switch (rank) {
        case "Unranked":
            return 0x808080; // Gray
        case "Bronce":
            return 0xCD7F32; // Bronze/Copper
        case "Plata":
            return 0xC0C0C0; // Silver
        case "Oro":
            return 0xFFD700; // Gold
        case "Diamante":
            return 0x00CED1; // Diamond blue/cyan
        case "Maestro":
            return 0x9370DB; // Purple
        case "Leyenda":
            return 0xFF4500; // Orange red
        default:
            return 0x808080; // Default to gray
    }
};
// Get player's rank (check if classified, otherwise calculate from ELO)
const getPlayerRank = (p) => __awaiter(void 0, void 0, void 0, function* () {
    const rank = yield (0, rank_1.getPlayerRank)(p.auth);
    if (rank === null) {
        // Not classified, show "Unranked"
        return "Unranked";
    }
    // Return the rank (either from DB or calculated from ELO)
    return rank;
});
const sendMessage = (msg, p) => {
    if (p) {
        index_1.room.sendAnnouncement(`[AH] ${msg}`, p.id, 0xd6cedb, "small", 2);
    }
    else {
        index_1.room.sendAnnouncement(`[Server] ${msg}`, undefined, 0xd6cedb, "small", 0);
    }
};
exports.sendMessage = sendMessage;
const playerMessage = (p, msg) => __awaiter(void 0, void 0, void 0, function* () {
    if (p.afk) {
        (0, exports.sendMessage)(`Estas AFK. Escribe "!back" para volver.`, p);
        return;
    }
    const card = p.cardsAnnounced < 1 ? `` : p.cardsAnnounced < 2 ? `🟨 ` : `🟥 `;
    const rank = yield getPlayerRank(p);
    const rankColor = getRankColor(rank);
    index_1.room.sendAnnouncement(`[${rank}] ${card}${p.name}: ${msg}`, undefined, rankColor, "normal", 1);
});
exports.playerMessage = playerMessage;
