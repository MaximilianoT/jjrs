import { room, players, PlayerAugmented, db, game, Game } from "..";
import * as fs from "fs";
import { sendMessage } from "./message";
import { sleep } from "./utils";
import { toAug } from "..";
import { teamSize } from "./settings";
import { changeElo } from "./elo";
import {
  incrementRankedMatches,
  completeClassification,
  getRankedMatchesPlayed,
  isClassified,
  updatePlayerRank,
  getPlayerRank as getPlayerRankFromDb,
  checkPromotionEligibility,
  enterPromotion,
  handlePromotionResult,
  checkDemotionEligibility,
  enterDemotion,
  handleDemotionResult,
  getNextRank,
} from "./rank";
import { recordMatch, MatchData, MatchPlayerData } from "./db";
import { cleanCardIndicators } from "./foul";
import { isVIP } from "./vip";

let isRunning: boolean = false;
export let isRanked: boolean = false;

// Simple balance for unranked (just count players)
const balanceTeams = () => {
  if (isRanked) {
    return;
  }
  // To be used only during unranked
  if (red().length > blue().length + 1) {
    room.setPlayerTeam(red()[0].id, 2);
  } else if (red().length + 1 < blue().length) {
    room.setPlayerTeam(blue()[0].id, 1);
  }
};

// ELO-based team balancing using greedy algorithm
// VIP players are prioritized (sorted first), then by ELO
const balanceTeamsByElo = async (playersToBalance: PlayerObject[]): Promise<void> => {
  // Get ELO and VIP status for each player from database
  const playersWithData: Array<{ player: PlayerObject; elo: number; isVIP: boolean }> = [];
  
  for (const p of playersToBalance) {
    try {
      const playerData = await db.get("SELECT elo FROM players WHERE auth = ?", [toAug(p).auth]);
      const elo = playerData?.elo || toAug(p).elo || 1100;
      const playerAuth = toAug(p).auth;
      const isVIPStatus = playerAuth ? await isVIP(playerAuth) : false;
      playersWithData.push({ player: p, elo, isVIP: isVIPStatus });
    } catch (e) {
      // Fallback to in-memory ELO if DB lookup fails
      const playerAuth = toAug(p).auth;
      const isVIPStatus = playerAuth ? await isVIP(playerAuth).catch(() => false) : false;
      playersWithData.push({ player: p, elo: toAug(p).elo || 1100, isVIP: isVIPStatus });
    }
  }
  
  // Sort by VIP status first (VIP players first), then by ELO (highest first)
  playersWithData.sort((a, b) => {
    // VIP players come first
    if (a.isVIP && !b.isVIP) return -1;
    if (!a.isVIP && b.isVIP) return 1;
    // If both have same VIP status, sort by ELO (highest first)
    return b.elo - a.elo;
  });
  
  // Initialize teams
  let redTotal = 0;
  let blueTotal = 0;
  const redTeam: PlayerObject[] = [];
  const blueTeam: PlayerObject[] = [];
  
  // Greedy algorithm: assign highest priority player (VIP first, then highest ELO) to team with lower total
  for (const { player, elo } of playersWithData) {
    if (redTotal <= blueTotal) {
      redTeam.push(player);
      redTotal += elo;
    } else {
      blueTeam.push(player);
      blueTotal += elo;
    }
  }
  
  // Assign players to teams
  redTeam.forEach((p) => room.setPlayerTeam(p.id, 1));
  blueTeam.forEach((p) => room.setPlayerTeam(p.id, 2));
  
  const diff = Math.abs(redTotal - blueTotal);
  if (diff > 50) {
    
  } else {
    sendMessage(`✓ Equipos balanceados. Diferencia de ELO: ${diff} puntos.`);
  }
};

export const handlePlayerLeaveOrAFK = async () => {
  if (players.filter((p) => !p.afk).length < 1) {
    room.stopGame();
    sleep(5000); // this is important to cancel all ongoing animations when match stops
    room.startGame();
  }
  await sleep(100);
  if (!isRanked) {
    balanceTeams();
  }
  if (isRanked && !process.env.DEBUG) {
    if ([...red(), ...blue()].length <= 2) {
      isRanked = false;
      sendMessage("Solo 2 jugadores restantes. Cancelando juego clasificatorio.");
    }
  }
};

const handleWin = async (game: Game, winnerTeamId: TeamID) => {

  try {
    const scores = room.getScores();
    const redScore = scores?.red || 0;
    const blueScore = scores?.blue || 0;
    
    // Calculate match duration
    const durationSeconds = Math.floor((new Date().getTime() - game.startTime) / 1000);
    
    // Get ELO before changes
    const eloBeforeMap = new Map<string, number>();
    for (const holdPlayer of game.holdPlayers) {
      const playerData = await db.get("SELECT elo FROM players WHERE auth = ?", [holdPlayer.auth]);
      if (playerData) {
        eloBeforeMap.set(holdPlayer.auth, playerData.elo || 1100);
      }
    }
    
    const changes = await changeElo(game, winnerTeamId)

    changes.forEach((co) => {
      const p = room.getPlayer(co.id);
      if (p) {
        sendMessage(
          `ELO: ${toAug(p).elo} → ${toAug(p).elo + co.change} (${co.change > 0 ? "+" : ""}${co.change})`,
          p,
        );
      }
    });

    changes.forEach((co) => {
      if (players.map((p) => p.id).includes(co.id)) {
        const pp = room.getPlayer(co.id);
        if (pp) {
          toAug(pp).elo += co.change;
        } // change elo on server just for showing in chat. when running two instances of the server, this may be not accurate, although it is always accurate in DB (because the changes and calculations are always based on DB data, not on in game elo. false elo will be corrected on reconnect.)
      }
    });
    
    // Prepare match history data
    const matchPlayers: MatchPlayerData[] = [];
    
    // Handle classification and rank updates for all players in the match
    // Note: ELO has already been updated in database by changeElo()
    for (const change of changes) {
      const playerAuth = change.auth;
      const holdPlayer = game.holdPlayers.find(hp => hp.auth === playerAuth);
      
      if (!holdPlayer) continue;
      
      // Get match stats for this player
      const matchStats = game.playerStats.get(playerAuth) || { goals: 0, assists: 0, ownGoals: 0 };
      
      // Get ELO before and after
      const eloBefore = eloBeforeMap.get(playerAuth) || 1100;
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
      await incrementRankedMatches(playerAuth);
      
      // Get updated ELO from database (after changeElo() update)
      const playerData = await db.get("SELECT elo, ranked_matches_played, is_classified FROM players WHERE auth = ?", [playerAuth]);
      
      if (!playerData) {
        continue;
      }
      
      const matchesPlayed = playerData.ranked_matches_played || 0;
      const classified = playerData.is_classified === 1;
      const currentElo = playerData.elo || 1100;
      
      // Check if player just completed classification (reached 20 matches)
      if (!classified && matchesPlayed >= 20) {
        // Complete classification (assigns rank based on current ELO)
        await completeClassification(playerAuth);
        
        // Get player name for message
        const playerInGame = players.find(p => p.auth === playerAuth);
        if (playerInGame) {
          const finalRank = await getPlayerRankFromDb(playerAuth);
          sendMessage(
            `🎉 ${playerInGame.name} ha completado la clasificación! Rango: ${finalRank || "Bronce"}`
          );
        }
      }
      
      // Update player rank based on new ELO (if classified)
      if (classified) {
        await updatePlayerRank(playerAuth, currentElo);
        
        // Check if player is in promotion or demotion
        const playerState = await db.get(
          "SELECT in_promotion, in_demotion FROM players WHERE auth = ?",
          [playerAuth]
        );
        
        const inPromotion = playerState?.in_promotion === 1;
        const inDemotion = playerState?.in_demotion === 1;
        
        if (inPromotion) {
          // Handle promotion result
          const result = await handlePromotionResult(playerAuth, won);
          if (result.completed) {
            const playerInGame = players.find(p => p.auth === playerAuth);
            if (playerInGame) {
              if (result.promoted) {
                const newRank = await getPlayerRankFromDb(playerAuth);
                sendMessage(
                  `🎉 ${playerInGame.name} ha sido promovido a ${newRank || "siguiente rango"}!`,
                  playerInGame
                );
                sendMessage(`${playerInGame.name} ha sido promovido a ${newRank || "siguiente rango"}!`);
              } else {
                sendMessage(
                  `❌ ${playerInGame.name} no logró la promoción. ELO reducido.`,
                  playerInGame
                );
              }
            }
          }
        } else if (inDemotion) {
          // Handle demotion result
          const result = await handleDemotionResult(playerAuth, won);
          if (result.completed) {
            const playerInGame = players.find(p => p.auth === playerAuth);
            if (playerInGame) {
              if (result.demoted) {
                const newRank = await getPlayerRankFromDb(playerAuth);
                sendMessage(
                  `⬇️ ${playerInGame.name} ha sido degradado a ${newRank || "rango anterior"}.`,
                  playerInGame
                );
                sendMessage(`${playerInGame.name} descendio ${newRank || "rango anterior"}.`);
              } else {
                sendMessage(
                  `✅ ${playerInGame.name} evitó el descenso!`,
                  playerInGame
                );
              }
            }
          }
        } else {
          // Check if player should enter promotion or demotion
          const shouldPromote = await checkPromotionEligibility(playerAuth);
          const shouldDemote = await checkDemotionEligibility(playerAuth);
          
          if (shouldPromote) {
            await enterPromotion(playerAuth);
            const playerInGame = players.find(p => p.auth === playerAuth);
            if (playerInGame) {
              const currentRank = await getPlayerRankFromDb(playerAuth);
              const nextRank = currentRank ? getNextRank(currentRank) : null;
              
              if (nextRank) {
                const nextRankConfig = await db.get(
                  "SELECT promotion_wins_required, promotion_matches FROM rank_config WHERE rank = ?",
                  [nextRank]
                );
                const winsRequired = nextRankConfig?.promotion_wins_required || 3;
                const matchesRequired = nextRankConfig?.promotion_matches || 6;
                sendMessage(
                  `🎯 ${playerInGame.name} entró en promoción a ${nextRank}! Necesita ${winsRequired}/${matchesRequired} victorias.`,
                  playerInGame
                );
                sendMessage(`${playerInGame.name} entró en promoción a ${nextRank}!`);
              }
            }
          } else if (shouldDemote) {
            await enterDemotion(playerAuth);
            const playerInGame = players.find(p => p.auth === playerAuth);
            if (playerInGame) {
              const currentRank = await getPlayerRankFromDb(playerAuth);
              const rankConfig = await db.get(
                "SELECT demotion_wins_required, demotion_matches FROM rank_config WHERE rank = ?",
                [currentRank]
              );
              const winsRequired = rankConfig?.demotion_wins_required || 3;
              const matchesRequired = rankConfig?.demotion_matches || 6;
              sendMessage(
                `⚠️ ${playerInGame.name} entró en riesgo de descenso! Necesita ${winsRequired}/${matchesRequired} victorias para evitarlo.`,
                playerInGame
              );
            }
          }
        }
      }
    }
    
    // Record match in history (only if there are players)
    if (matchPlayers.length > 0) {
      const matchData: MatchData = {
        isRanked: isRanked,
        redScore,
        blueScore,
        winnerTeam: winnerTeamId,
        durationSeconds,
        players: matchPlayers
      };
      await recordMatch(matchData);
    }
  } catch (e) {
    console.log("Error during handling ELO:", e);
  }
};
const red = () => room.getPlayerList().filter((p) => p.team == 1);
const blue = () => room.getPlayerList().filter((p) => p.team == 2);
const spec = () => room.getPlayerList().filter((p) => p.team == 0);
const both = () =>
  room.getPlayerList().filter((p) => p.team == 1 || p.team == 2);
const ready = () => room.getPlayerList().filter((p) => !toAug(p).afk);

const maxTeamSize = process.env.DEBUG ? 1 : teamSize;

// Check if current match should be a warm-up (unranked) match
const isWarmUpMatch = (): boolean => {
  return ready().length < maxTeamSize * 2;
};

// Set game settings based on match type
const setGameSettings = (isWarmUp: boolean) => {
  let timeLimit = 5;
  if (isWarmUp) {
    // Warm-up match: 3 goals, 5 minutes (same as ranked per requirements)
    room.setScoreLimit(3);
    room.setTimeLimit(5);
  } else {
    // Ranked match: 3 goals, 5 minutes
    room.setScoreLimit(3);
    room.setTimeLimit(5);
  }
  
  if (process.env.DEBUG) {
    room.setScoreLimit(1);
    room.setTimeLimit(1);
    timeLimit = 1;
  }
  
  // Update game time limit if game exists
  if (game) {
    game.timeLimit = timeLimit;
  }
};

export const addToGame = (room: RoomObject, p: PlayerObject) => {
  if (game && isRanked && [...red(), ...blue()].length <= maxTeamSize * 2) {
    return;
  }
  if (game && (toAug(p).cardsAnnounced >= 2 || toAug(p).foulsMeter >= 2)) {
    return;
  }
  if (red().length > blue().length) {
    room.setPlayerTeam(p.id, 2);
  } else {
    room.setPlayerTeam(p.id, 1);
  }
};

const initChooser = (room: RoomObject) => {
  const refill = async () => {
    const specs = spec().filter((p) => !toAug(p).afk);
    
    // Sort specs by VIP status first (VIP players first), then by join order
    const specsWithVIP: Array<{ player: PlayerObject; isVIP: boolean }> = [];
    for (const p of specs) {
      const playerAuth = toAug(p).auth;
      const isVIPStatus = playerAuth ? await isVIP(playerAuth).catch(() => false) : false;
      specsWithVIP.push({ player: p, isVIP: isVIPStatus });
    }
    
    // Sort: VIP players first, then others
    specsWithVIP.sort((a, b) => {
      if (a.isVIP && !b.isVIP) return -1;
      if (!a.isVIP && b.isVIP) return 1;
      return 0; // Keep original order for same VIP status
    });
    
    // Add VIP players first, then others
    for (let i = 0; i < specsWithVIP.length; i++) {
      const toTeam = i % 2 == 0 ? 1 : 2;
      room.setPlayerTeam(specsWithVIP[i].player.id, toTeam);
    }
  };

  const isEnoughPlayers = () => ready().length >= maxTeamSize * 2;

  if (room.getScores()) {
    isRunning = true;
  }

  const _onTeamGoal = room.onTeamGoal;
  room.onTeamGoal = (team) => {
    if (game) {
      game.inPlay = false;
      game.animation = true;
      game.boostCount = 0;
      game.ballRotation.power = 0;
      game.positionsDuringPass = [];
      players.forEach((p) => (p.canCallFoulUntil = 0));
      game.eventCounter += 1;
      if (isRanked) {
        const evC = game.eventCounter;
        const gameId = game.id;
        const dirKick = team == 1 ? -1 : 1;
        setTimeout(() => {
          if (
            room.getBallPosition()?.x == 0 &&
            room.getBallPosition()?.y == 0 &&
            game?.eventCounter == evC &&
            game?.id == gameId
          ) {
            room.setDiscProperties(0, {
              xspeed: dirKick * 2,
              yspeed: Math.random(),
            });
            sendMessage(
              "La pelota no fue tocada por 35 segundos, por lo tanto se movio automaticamente.",
            );
          }
        }, 35000);
      }
    }
    _onTeamGoal(team);
  };

  const _onTeamVictory = room.onTeamVictory;
  room.onTeamVictory = async (scores) => {
    if (_onTeamVictory) {
      _onTeamVictory(scores);
    }
    const winTeam = scores.red > scores.blue ? 1 : 2;
    const loseTeam = scores.red > scores.blue ? 2 : 1;
    if (isRanked) {
      if (!game) {
        return;
      }
      await handleWin(game, winTeam);
    }
    
    // Clean card indicators from all player names after match finishes
    cleanCardIndicators();
    
    sendMessage("Calentamiento: 10 seconds.");
    await sleep(10000);
    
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
        } else {
          room.setPlayerTeam(p.id, 1);
        }
        i++;
      });
      setGameSettings(true);
      sendMessage("Partido de entrenamiento (sin clasificar).");
    } else {
      // Ranked match: balance by ELO
      await balanceTeamsByElo(readyPlayers);
      isRanked = true;
      setGameSettings(false);
      sendMessage("JUEGO CLASIFICATORIO INICIADO.");
    }
    
    room.startGame();
  };
};

export default initChooser;
