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
exports.addToGame = exports.handlePlayerLeaveOrAFK = void 0;
const __1 = require("..");
const message_1 = require("./message");
const __2 = require("..");
const utils_1 = require("./utils");
const __3 = require("..");
const settings_1 = require("./settings");
const elo_1 = require("./elo");
const rank_1 = require("./rank");
const db_1 = require("./db");
/* This manages teams and players depending
 * on being during ranked game or draft phase. */
const maxTeamSize = process.env.DEBUG ? 1 : settings_1.teamSize;
let isRunning = false;
let isRanked = false;
// Simple balance for unranked (just count players)
const balanceTeams = () => {
    if (isRanked) {
        return;
    }
    // To be used only during unranked
    if (red().length > blue().length + 1) {
        __1.room.setPlayerTeam(red()[0].id, 2);
    }
    else if (red().length + 1 < blue().length) {
        __1.room.setPlayerTeam(blue()[0].id, 1);
    }
};
// ELO-based team balancing using greedy algorithm
const balanceTeamsByElo = (playersToBalance) => __awaiter(void 0, void 0, void 0, function* () {
    // Get ELO for each player from database
    const playersWithElo = [];
    for (const p of playersToBalance) {
        try {
            const playerData = yield __1.db.get("SELECT elo FROM players WHERE auth = ?", [(0, __3.toAug)(p).auth]);
            const elo = (playerData === null || playerData === void 0 ? void 0 : playerData.elo) || (0, __3.toAug)(p).elo || 1000;
            playersWithElo.push({ player: p, elo });
        }
        catch (e) {
            // Fallback to in-memory ELO if DB lookup fails
            playersWithElo.push({ player: p, elo: (0, __3.toAug)(p).elo || 1000 });
        }
    }
    // Sort by ELO (highest first)
    playersWithElo.sort((a, b) => b.elo - a.elo);
    // Initialize teams
    let redTotal = 0;
    let blueTotal = 0;
    const redTeam = [];
    const blueTeam = [];
    // Greedy algorithm: assign highest ELO player to team with lower total
    for (const { player, elo } of playersWithElo) {
        if (redTotal <= blueTotal) {
            redTeam.push(player);
            redTotal += elo;
        }
        else {
            blueTeam.push(player);
            blueTotal += elo;
        }
    }
    // Assign players to teams
    redTeam.forEach((p) => __1.room.setPlayerTeam(p.id, 1));
    blueTeam.forEach((p) => __1.room.setPlayerTeam(p.id, 2));
    const diff = Math.abs(redTotal - blueTotal);
    if (diff > 50) {
    }
    else {
        (0, message_1.sendMessage)(`✓ Equipos balanceados. Diferencia de ELO: ${diff} puntos.`);
    }
});
const handlePlayerLeaveOrAFK = () => __awaiter(void 0, void 0, void 0, function* () {
    if (__1.players.filter((p) => !p.afk).length < 1) {
        __1.room.stopGame();
        (0, utils_1.sleep)(5000); // this is important to cancel all ongoing animations when match stops
        __1.room.startGame();
    }
    yield (0, utils_1.sleep)(100);
    if (!isRanked) {
        balanceTeams();
    }
    if (isRanked && !process.env.DEBUG) {
        if ([...red(), ...blue()].length <= 2) {
            isRanked = false;
            (0, message_1.sendMessage)("Solo 2 jugadores restantes. Cancelando juego clasificatorio.");
        }
    }
});
exports.handlePlayerLeaveOrAFK = handlePlayerLeaveOrAFK;
const handleWin = (game, winnerTeamId) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const scores = __1.room.getScores();
        const redScore = (scores === null || scores === void 0 ? void 0 : scores.red) || 0;
        const blueScore = (scores === null || scores === void 0 ? void 0 : scores.blue) || 0;
        // Calculate match duration
        const durationSeconds = Math.floor((new Date().getTime() - game.startTime) / 1000);
        // Get ELO before changes
        const eloBeforeMap = new Map();
        for (const holdPlayer of game.holdPlayers) {
            const playerData = yield __1.db.get("SELECT elo FROM players WHERE auth = ?", [holdPlayer.auth]);
            if (playerData) {
                eloBeforeMap.set(holdPlayer.auth, playerData.elo || 1000);
            }
        }
        const changes = yield (0, elo_1.changeElo)(game, winnerTeamId);
        changes.forEach((co) => {
            const p = __1.room.getPlayer(co.id);
            if (p) {
                (0, message_1.sendMessage)(`ELO: ${(0, __3.toAug)(p).elo} → ${(0, __3.toAug)(p).elo + co.change} (${co.change > 0 ? "+" : ""}${co.change})`, p);
            }
        });
        changes.forEach((co) => {
            if (__1.players.map((p) => p.id).includes(co.id)) {
                const pp = __1.room.getPlayer(co.id);
                if (pp) {
                    (0, __3.toAug)(pp).elo += co.change;
                } // change elo on server just for showing in chat. when running two instances of the server, this may be not accurate, although it is always accurate in DB (because the changes and calculations are always based on DB data, not on in game elo. false elo will be corrected on reconnect.)
            }
        });
        // Prepare match history data
        const matchPlayers = [];
        // Handle classification and rank updates for all players in the match
        // Note: ELO has already been updated in database by changeElo()
        for (const change of changes) {
            const playerAuth = change.auth;
            const holdPlayer = game.holdPlayers.find(hp => hp.auth === playerAuth);
            if (!holdPlayer)
                continue;
            // Get match stats for this player
            const matchStats = game.playerStats.get(playerAuth) || { goals: 0, assists: 0, ownGoals: 0 };
            // Get ELO before and after
            const eloBefore = eloBeforeMap.get(playerAuth) || 1000;
            const eloAfter = eloBefore + change.change;
            const won = holdPlayer.team === winnerTeamId;
            // Add to match players array
            matchPlayers.push({
                auth: playerAuth,
                team: holdPlayer.team,
                eloBefore,
                eloAfter,
                eloChange: change.change,
                goals: matchStats.goals,
                assists: matchStats.assists,
                ownGoals: matchStats.ownGoals,
                won
            });
            // Increment ranked matches played (only for ranked matches)
            yield (0, rank_1.incrementRankedMatches)(playerAuth);
            // Get updated ELO from database (after changeElo() update)
            const playerData = yield __1.db.get("SELECT elo, ranked_matches_played, is_classified FROM players WHERE auth = ?", [playerAuth]);
            if (!playerData) {
                continue;
            }
            const matchesPlayed = playerData.ranked_matches_played || 0;
            const classified = playerData.is_classified === 1;
            const currentElo = playerData.elo || 1000;
            // Check if player just completed classification (reached 20 matches)
            if (!classified && matchesPlayed >= 20) {
                // Complete classification (assigns rank based on current ELO)
                yield (0, rank_1.completeClassification)(playerAuth);
                // Get player name for message
                const playerInGame = __1.players.find(p => p.auth === playerAuth);
                if (playerInGame) {
                    const finalRank = yield (0, rank_1.getPlayerRank)(playerAuth);
                    (0, message_1.sendMessage)(`🎉 ${playerInGame.name} ha completado la clasificación! Rango: ${finalRank || "Bronce"}`);
                }
            }
            // Update player rank based on new ELO (if classified)
            if (classified) {
                yield (0, rank_1.updatePlayerRank)(playerAuth, currentElo);
                // Check if player is in promotion or demotion
                const playerState = yield __1.db.get("SELECT in_promotion, in_demotion FROM players WHERE auth = ?", [playerAuth]);
                const inPromotion = (playerState === null || playerState === void 0 ? void 0 : playerState.in_promotion) === 1;
                const inDemotion = (playerState === null || playerState === void 0 ? void 0 : playerState.in_demotion) === 1;
                if (inPromotion) {
                    // Handle promotion result
                    const result = yield (0, rank_1.handlePromotionResult)(playerAuth, won);
                    if (result.completed) {
                        const playerInGame = __1.players.find(p => p.auth === playerAuth);
                        if (playerInGame) {
                            if (result.promoted) {
                                const newRank = yield (0, rank_1.getPlayerRank)(playerAuth);
                                (0, message_1.sendMessage)(`🎉 ${playerInGame.name} ha sido promovido a ${newRank || "siguiente rango"}!`, playerInGame);
                                (0, message_1.sendMessage)(`${playerInGame.name} ha sido promovido a ${newRank || "siguiente rango"}!`);
                            }
                            else {
                                (0, message_1.sendMessage)(`❌ ${playerInGame.name} no logró la promoción. ELO reducido.`, playerInGame);
                            }
                        }
                    }
                }
                else if (inDemotion) {
                    // Handle demotion result
                    const result = yield (0, rank_1.handleDemotionResult)(playerAuth, won);
                    if (result.completed) {
                        const playerInGame = __1.players.find(p => p.auth === playerAuth);
                        if (playerInGame) {
                            if (result.demoted) {
                                const newRank = yield (0, rank_1.getPlayerRank)(playerAuth);
                                (0, message_1.sendMessage)(`⬇️ ${playerInGame.name} ha sido degradado a ${newRank || "rango anterior"}.`, playerInGame);
                                (0, message_1.sendMessage)(`${playerInGame.name} ha sido degradado a ${newRank || "rango anterior"}.`);
                            }
                            else {
                                (0, message_1.sendMessage)(`✅ ${playerInGame.name} evitó la degradación!`, playerInGame);
                            }
                        }
                    }
                }
                else {
                    // Check if player should enter promotion or demotion
                    const shouldPromote = yield (0, rank_1.checkPromotionEligibility)(playerAuth);
                    const shouldDemote = yield (0, rank_1.checkDemotionEligibility)(playerAuth);
                    if (shouldPromote) {
                        yield (0, rank_1.enterPromotion)(playerAuth);
                        const playerInGame = __1.players.find(p => p.auth === playerAuth);
                        if (playerInGame) {
                            const currentRank = yield (0, rank_1.getPlayerRank)(playerAuth);
                            const nextRank = currentRank ? (0, rank_1.getNextRank)(currentRank) : null;
                            if (nextRank) {
                                const nextRankConfig = yield __1.db.get("SELECT promotion_wins_required, promotion_matches FROM rank_config WHERE rank = ?", [nextRank]);
                                const winsRequired = (nextRankConfig === null || nextRankConfig === void 0 ? void 0 : nextRankConfig.promotion_wins_required) || 3;
                                const matchesRequired = (nextRankConfig === null || nextRankConfig === void 0 ? void 0 : nextRankConfig.promotion_matches) || 6;
                                (0, message_1.sendMessage)(`🎯 ${playerInGame.name} entró en promoción a ${nextRank}! Necesita ${winsRequired}/${matchesRequired} victorias.`, playerInGame);
                                (0, message_1.sendMessage)(`${playerInGame.name} entró en promoción a ${nextRank}!`);
                            }
                        }
                    }
                    else if (shouldDemote) {
                        yield (0, rank_1.enterDemotion)(playerAuth);
                        const playerInGame = __1.players.find(p => p.auth === playerAuth);
                        if (playerInGame) {
                            const currentRank = yield (0, rank_1.getPlayerRank)(playerAuth);
                            const rankConfig = yield __1.db.get("SELECT demotion_wins_required, demotion_matches FROM rank_config WHERE rank = ?", [currentRank]);
                            const winsRequired = (rankConfig === null || rankConfig === void 0 ? void 0 : rankConfig.demotion_wins_required) || 3;
                            const matchesRequired = (rankConfig === null || rankConfig === void 0 ? void 0 : rankConfig.demotion_matches) || 6;
                            (0, message_1.sendMessage)(`⚠️ ${playerInGame.name} entró en riesgo de degradación! Necesita ${winsRequired}/${matchesRequired} victorias para evitar la degradación.`, playerInGame);
                        }
                    }
                }
            }
        }
        // Record match in history (only if there are players)
        if (matchPlayers.length > 0) {
            const matchData = {
                isRanked: isRanked,
                redScore,
                blueScore,
                winnerTeam: winnerTeamId,
                durationSeconds,
                players: matchPlayers
            };
            yield (0, db_1.recordMatch)(matchData);
        }
    }
    catch (e) {
        console.log("Error during handling ELO:", e);
    }
});
const red = () => __1.room.getPlayerList().filter((p) => p.team == 1);
const blue = () => __1.room.getPlayerList().filter((p) => p.team == 2);
const spec = () => __1.room.getPlayerList().filter((p) => p.team == 0);
const both = () => __1.room.getPlayerList().filter((p) => p.team == 1 || p.team == 2);
const ready = () => __1.room.getPlayerList().filter((p) => !(0, __3.toAug)(p).afk);
// Check if current match should be a warm-up (unranked) match
const isWarmUpMatch = () => {
    return ready().length < maxTeamSize * 2;
};
// Set game settings based on match type
const setGameSettings = (isWarmUp) => {
    let timeLimit = 5;
    if (isWarmUp) {
        // Warm-up match: 3 goals, 5 minutes (same as ranked per requirements)
        __1.room.setScoreLimit(3);
        __1.room.setTimeLimit(5);
    }
    else {
        // Ranked match: 3 goals, 5 minutes
        __1.room.setScoreLimit(3);
        __1.room.setTimeLimit(5);
    }
    if (process.env.DEBUG) {
        __1.room.setScoreLimit(1);
        __1.room.setTimeLimit(1);
        timeLimit = 1;
    }
    // Update game time limit if game exists
    if (__2.game) {
        __2.game.timeLimit = timeLimit;
    }
};
const addToGame = (room, p) => {
    if (__2.game && isRanked && [...red(), ...blue()].length <= maxTeamSize * 2) {
        return;
    }
    if (__2.game && ((0, __3.toAug)(p).cardsAnnounced >= 2 || (0, __3.toAug)(p).foulsMeter >= 2)) {
        return;
    }
    if (red().length > blue().length) {
        room.setPlayerTeam(p.id, 2);
    }
    else {
        room.setPlayerTeam(p.id, 1);
    }
};
exports.addToGame = addToGame;
const initChooser = (room) => {
    const refill = () => {
        const specs = spec().filter((p) => !(0, __3.toAug)(p).afk);
        for (let i = 0; i < specs.length; i++) {
            const toTeam = i % 2 == 0 ? 1 : 2;
            room.setPlayerTeam(specs[i].id, toTeam);
        }
    };
    const isEnoughPlayers = () => ready().length >= maxTeamSize * 2;
    if (room.getScores()) {
        isRunning = true;
    }
    const _onTeamGoal = room.onTeamGoal;
    room.onTeamGoal = (team) => {
        if (__2.game) {
            __2.game.inPlay = false;
            __2.game.animation = true;
            __2.game.boostCount = 0;
            __2.game.ballRotation.power = 0;
            __2.game.positionsDuringPass = [];
            __1.players.forEach((p) => (p.canCallFoulUntil = 0));
            __2.game.eventCounter += 1;
            if (isRanked) {
                const evC = __2.game.eventCounter;
                const gameId = __2.game.id;
                const dirKick = team == 1 ? -1 : 1;
                setTimeout(() => {
                    var _a, _b;
                    if (((_a = room.getBallPosition()) === null || _a === void 0 ? void 0 : _a.x) == 0 &&
                        ((_b = room.getBallPosition()) === null || _b === void 0 ? void 0 : _b.y) == 0 &&
                        (__2.game === null || __2.game === void 0 ? void 0 : __2.game.eventCounter) == evC &&
                        (__2.game === null || __2.game === void 0 ? void 0 : __2.game.id) == gameId) {
                        room.setDiscProperties(0, {
                            xspeed: dirKick * 2,
                            yspeed: Math.random(),
                        });
                        (0, message_1.sendMessage)("La pelota no fue tocada por 35 segundos, por lo tanto se movio automaticamente.");
                    }
                }, 35000);
            }
        }
        _onTeamGoal(team);
    };
    const _onTeamVictory = room.onTeamVictory;
    room.onTeamVictory = (scores) => __awaiter(void 0, void 0, void 0, function* () {
        if (_onTeamVictory) {
            _onTeamVictory(scores);
        }
        const winTeam = scores.red > scores.blue ? 1 : 2;
        const loseTeam = scores.red > scores.blue ? 2 : 1;
        if (isRanked) {
            if (!__2.game) {
                return;
            }
            yield handleWin(__2.game, winTeam);
        }
        (0, message_1.sendMessage)("Calentamiento: 10 seconds.");
        yield (0, utils_1.sleep)(10000);
        // Reset all players to spectators
        ready().forEach((p) => room.setPlayerTeam(p.id, 0));
        // Check if this should be a warm-up match
        const readyPlayers = ready();
        const warmUp = isWarmUpMatch();
        if (warmUp) {
            // Warm-up match: simple alternating assignment, unranked
            isRanked = false;
            let i = 0;
            readyPlayers.forEach((p) => {
                if (i % 2) {
                    room.setPlayerTeam(p.id, 2);
                }
                else {
                    room.setPlayerTeam(p.id, 1);
                }
                i++;
            });
            setGameSettings(true);
            (0, message_1.sendMessage)("Partido de entrenamiento (sin clasificar).");
        }
        else {
            // Ranked match: balance by ELO
            yield balanceTeamsByElo(readyPlayers);
            isRanked = true;
            setGameSettings(false);
            (0, message_1.sendMessage)("JUEGO CLASIFICATORIO INICIADO.");
        }
        room.startGame();
    });
};
exports.default = initChooser;
