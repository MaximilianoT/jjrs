"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleCommand = exports.isCommand = void 0;
const message_1 = require("./message");
const fs = __importStar(require("fs"));
const index_1 = require("../index");
const chooser_1 = require("./chooser");
const index_2 = require("../index");
const config_1 = __importDefault(require("../config"));
const rank_1 = require("./rank");
const isCommand = (msg) => msg.trim().startsWith("!");
exports.isCommand = isCommand;
const handleCommand = (p, msg) => {
    let commandText = msg.trim().slice(1);
    let commandName = commandText.split(" ")[0];
    let commandArgs = commandText.split(" ").slice(1);
    if (commands[commandName]) {
        commands[commandName](p, commandArgs);
    }
};
exports.handleCommand = handleCommand;
const commands = {
    afk: (p) => setAfk(p),
    back: (p) => setBack(p),
    discord: (p) => showDiscord(p),
    dc: (p) => showDiscord(p),
    bb: (p) => bb(p),
    help: (p) => showHelp(p),
    admin: (p, args) => adminLogin(p, args),
    rs: (p) => rs(p),
    script: (p) => script(p),
    version: (p) => showVersion(p),
    rank: (p) => showRank(p),
    showrank: (p) => showRankPublic(p),
    rankinfo: (p) => showRankInfo(p),
};
// Cooldown system for !showrank (30 seconds)
const showRankCooldowns = new Map();
const SHOWRANK_COOLDOWN_MS = 30000; // 30 seconds
const adminLogin = (p, args) => {
    if (args.length < 1) {
        (0, message_1.sendMessage)("Uso: !admin tu_contraseña_de_admin", p);
        return;
    }
    if (args[0] === index_2.adminPass) {
        index_1.room.setPlayerAdmin(p.id, true);
        (0, message_1.sendMessage)("Login exitoso.", p);
    }
    else {
        (0, message_1.sendMessage)("Contraseña incorrecta.", p);
    }
};
const rs = (p) => {
    if (!index_1.room.getPlayer(p.id).admin) {
        (0, message_1.sendMessage)("❌ Comando solo para admins. Si eres admin, inicia sesión con !admin", p);
        return;
    }
    index_1.room.stopGame();
    const rsStadium = fs.readFileSync("./maps/rs5.hbs", {
        encoding: "utf8",
        flag: "r",
    });
    index_1.room.setCustomStadium(rsStadium);
    (0, message_1.sendMessage)(`${p.name} ha cambiado el mapa a JJRS`);
};
const setAfk = (p) => {
    p.afk = true;
    index_1.room.setPlayerTeam(p.id, 0);
    (0, message_1.sendMessage)("Ahora estas AFK.", p);
    (0, chooser_1.handlePlayerLeaveOrAFK)();
};
const setBack = (p) => {
    if (!p.afk) {
        (0, message_1.sendMessage)("Ya estas de vuelta.", p);
        return;
    }
    p.afk = false;
    (0, chooser_1.addToGame)(index_1.room, index_1.room.getPlayer(p.id));
    (0, message_1.sendMessage)("Ahora estas de vuelta.", p);
};
const showHelp = (p) => {
    const allCommands = Object.keys(commands).map((k) => "!" + k).join(", ");
    (0, message_1.sendMessage)(`${config_1.default.roomName}. Commands: ${allCommands}`, p);
    (0, message_1.sendMessage)(`\n📊 Rank Commands:\n` +
        `!rank - Ver tu información de rango (privado)\n` +
        `!showrank - Mostrar tu rango públicamente (cooldown 30s)\n` +
        `!rankinfo - Ver información de todos los rangos`, p);
};
const showDiscord = (p) => {
    (0, message_1.sendMessage)(`Discord: discord.gg/zupRtBMUjb`);
};
const bb = (p) => {
    index_1.room.kickPlayer(p.id, "Bye!\nJoin our Discord:\ndiscord.gg/zupRtBMUjb", false);
};
const script = (p) => {
    // If you did not change this line, thank you!
    (0, message_1.sendMessage)("JJRS is Open Source. Full Script: github.com/jakjus/jjrs", p);
};
const showVersion = (p) => {
    // If you did not change this line, thank you!
    (0, message_1.sendMessage)(`JJRS v${index_1.version}. Full Script: github.com/jakjus/jjrs`, p);
};
// !rank - Private message with rank info
const showRank = (p) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const playerData = yield index_1.db.get("SELECT elo, rank, is_classified, ranked_matches_played, in_promotion, in_demotion, promotion_wins, promotion_matches, demotion_wins, demotion_matches FROM players WHERE auth = ?", [p.auth]);
        if (!playerData) {
            (0, message_1.sendMessage)("No se encontraron datos del jugador.", p);
            return;
        }
        const elo = playerData.elo || 1000;
        const classified = playerData.is_classified === 1;
        const matchesPlayed = playerData.ranked_matches_played || 0;
        const currentRank = playerData.rank || (classified ? null : null);
        let message = `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        message += `📊 Información de Rango\n`;
        message += `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        if (!classified) {
            // Unranked player
            message += `Rango: Unranked (${matchesPlayed}/20 partidos)\n`;
            message += `ELO: ${elo}\n`;
            message += `\nCompleta 20 partidos clasificatorios para obtener tu rango.`;
        }
        else {
            // Classified player
            const rank = currentRank || "Bronce";
            message += `Rango: ${rank}\n`;
            message += `ELO: ${elo}\n`;
            // Show promotion/demotion status
            if (playerData.in_promotion === 1) {
                const promotionWins = playerData.promotion_wins || 0;
                const promotionMatches = playerData.promotion_matches || 0;
                const nextRank = (0, rank_1.getNextRank)(rank);
                const nextRankConfig = yield (0, rank_1.getRankConfig)(nextRank || "");
                const winsRequired = (nextRankConfig === null || nextRankConfig === void 0 ? void 0 : nextRankConfig.promotion_wins_required) || 3;
                const matchesRequired = (nextRankConfig === null || nextRankConfig === void 0 ? void 0 : nextRankConfig.promotion_matches) || 6;
                message += `\n🎯 En Promoción a ${nextRank}\n`;
                message += `Progreso: ${promotionWins}/${matchesRequired} victorias (${promotionMatches}/${matchesRequired} partidos)`;
            }
            else if (playerData.in_demotion === 1) {
                const demotionWins = playerData.demotion_wins || 0;
                const demotionMatches = playerData.demotion_matches || 0;
                const rankConfig = yield (0, rank_1.getRankConfig)(rank);
                const winsRequired = (rankConfig === null || rankConfig === void 0 ? void 0 : rankConfig.demotion_wins_required) || 3;
                const matchesRequired = (rankConfig === null || rankConfig === void 0 ? void 0 : rankConfig.demotion_matches) || 6;
                message += `\n⚠️ En Riesgo de Descenso\n`;
                message += `Progreso: ${demotionWins}/${matchesRequired} victorias (${demotionMatches}/${matchesRequired} partidos)`;
                message += `\nNecesitas ${winsRequired}/${matchesRequired} victorias para evitar el descenso..`;
            }
            else {
                // Show ELO needed for next rank
                const nextRank = (0, rank_1.getNextRank)(rank);
                if (nextRank) {
                    const nextRankConfig = yield (0, rank_1.getRankConfig)(nextRank);
                    const minElo = (nextRankConfig === null || nextRankConfig === void 0 ? void 0 : nextRankConfig.min_elo) || 0;
                    const eloNeeded = minElo - elo;
                    if (eloNeeded > 0) {
                        message += `\nELO necesario para ${nextRank}: +${eloNeeded}`;
                    }
                    else {
                        message += `\n🎯 ¡Eres elegible para promoción a ${nextRank}!`;
                    }
                }
                else {
                    message += `\n🏆 ¡Estás en el rango más alto!`;
                }
            }
        }
        message += `\n━━━━━━━━━━━━━━━━━━━━━━━━`;
        (0, message_1.sendMessage)(message, p);
    }
    catch (e) {
        console.log("Error showing rank:", e);
        (0, message_1.sendMessage)("Error al obtener información de rango.", p);
    }
});
// !showrank - Public message with cooldown
const showRankPublic = (p) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const now = Date.now();
        const lastUse = showRankCooldowns.get(p.auth);
        if (lastUse && now - lastUse < SHOWRANK_COOLDOWN_MS) {
            const remainingSeconds = Math.ceil((SHOWRANK_COOLDOWN_MS - (now - lastUse)) / 1000);
            (0, message_1.sendMessage)(`⏱️ Espera ${remainingSeconds} segundos antes de usar !showrank nuevamente.`, p);
            return;
        }
        // Update cooldown
        showRankCooldowns.set(p.auth, now);
        const playerData = yield index_1.db.get("SELECT elo, rank, is_classified, ranked_matches_played FROM players WHERE auth = ?", [p.auth]);
        if (!playerData) {
            (0, message_1.sendMessage)(`${p.name}: No se encontraron datos.`);
            return;
        }
        const elo = playerData.elo || 1000;
        const classified = playerData.is_classified === 1;
        if (!classified) {
            const matchesPlayed = playerData.ranked_matches_played || 0;
            (0, message_1.sendMessage)(`${p.name}: Unranked (${matchesPlayed}/20) - ELO: ${elo}`);
        }
        else {
            const rank = playerData.rank || "Bronce";
            (0, message_1.sendMessage)(`${p.name}: ${rank} - ELO: ${elo}`);
        }
    }
    catch (e) {
        console.log("Error showing public rank:", e);
        (0, message_1.sendMessage)("Error al obtener información de rango.", p);
    }
});
// !rankinfo - Show all ranks and ELO requirements
const showRankInfo = (p) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const ranks = yield index_1.db.all("SELECT rank, min_elo, max_elo, promotion_wins_required, promotion_matches, demotion_wins_required, demotion_matches FROM rank_config ORDER BY min_elo ASC");
        if (!ranks || ranks.length === 0) {
            (0, message_1.sendMessage)("No se encontró información de rangos.", p);
            return;
        }
        let message = `━━━━━━━━━━━━━━━━━━━━━━━━\n`;
        message += `📋 Sistema de Rangos\n`;
        message += `━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
        for (const rankData of ranks) {
            const rank = rankData.rank;
            const minElo = rankData.min_elo;
            const maxElo = rankData.max_elo;
            const promotionWins = rankData.promotion_wins_required;
            const promotionMatches = rankData.promotion_matches;
            const demotionWins = rankData.demotion_wins_required;
            const demotionMatches = rankData.demotion_matches;
            message += `🏅 ${rank}\n`;
            if (maxElo !== null) {
                message += `   ELO: ${minElo} - ${maxElo}\n`;
            }
            else {
                message += `   ELO: ${minElo}+\n`;
            }
            if (promotionWins > 0) {
                message += `   Promoción: ${promotionWins}/${promotionMatches} victorias\n`;
            }
            else {
                message += `   (Rango inicial)\n`;
            }
            message += `   Descenso: ${demotionWins}/${demotionMatches} victorias para evitar el descenso.\n`;
            message += `\n`;
        }
        message += `━━━━━━━━━━━━━━━━━━━━━━━━`;
        (0, message_1.sendMessage)(message, p);
    }
    catch (e) {
        console.log("Error showing rank info:", e);
        (0, message_1.sendMessage)("Error al obtener información de rangos.", p);
    }
});
