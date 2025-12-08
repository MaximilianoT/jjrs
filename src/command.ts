import { sendMessage } from "./message";
import * as fs from "fs";
import { room, PlayerAugmented, version, db } from "../index";
import { addToGame, handlePlayerLeaveOrAFK } from "./chooser";
import { adminPass } from "../index";
import config from "../config";
import {
  getPlayerRank,
  getRankedMatchesPlayed,
  isClassified,
  getNextRank,
  getRankConfig,
} from "./rank";

export const isCommand = (msg: string) => msg.trim().startsWith("!");
export const handleCommand = (p: PlayerAugmented, msg: string) => {
  let commandText = msg.trim().slice(1);
  let commandName = commandText.split(" ")[0];
  let commandArgs = commandText.split(" ").slice(1);
  if (commands[commandName]) {
    commands[commandName](p, commandArgs);
  }
};

type commandFunc = (p: PlayerAugmented, args: Array<string>) => void;
const commands: { [key: string]: commandFunc } = {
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
const showRankCooldowns = new Map<string, number>();
const SHOWRANK_COOLDOWN_MS = 30000; // 30 seconds

const adminLogin = (p: PlayerAugmented, args: string[]) => {
  if (args.length < 1) {
    sendMessage("Uso: !admin tu_contraseña_de_admin", p);
    return;
  }
  if (args[0] === adminPass) {
    room.setPlayerAdmin(p.id, true);
    sendMessage("Login exitoso.", p);
  } else {
    sendMessage("Contraseña incorrecta.", p);
  }
};

const rs = (p: PlayerAugmented) => {
  if (!room.getPlayer(p.id).admin) {
    sendMessage(
      "❌ Comando solo para admins. Si eres admin, inicia sesión con !admin",
      p,
    );
    return;
  }
  room.stopGame();
  const rsStadium = fs.readFileSync("./maps/rs5.hbs", {
    encoding: "utf8",
    flag: "r",
  });
  room.setCustomStadium(rsStadium);
  sendMessage(`${p.name} ha cambiado el mapa a JJRS`);
};

const setAfk = (p: PlayerAugmented) => {
  p.afk = true;
  room.setPlayerTeam(p.id, 0);
  sendMessage("Ahora estas AFK.", p);
  handlePlayerLeaveOrAFK();
};

const setBack = (p: PlayerAugmented) => {
  if (!p.afk) {
    sendMessage("Ya estas de vuelta.", p);
    return;
  }
  p.afk = false;
  addToGame(room, room.getPlayer(p.id));
  sendMessage("Ahora estas de vuelta.", p);
};

const showHelp = (p: PlayerAugmented) => {
  const allCommands = Object.keys(commands).map((k) => "!" + k).join(", ");
  sendMessage(
    `${config.roomName}. Commands: ${allCommands}`,
    p,
  );
  sendMessage(
    `\n📊 Rank Commands:\n` +
    `!rank - Ver tu información de rango (privado)\n` +
    `!showrank - Mostrar tu rango públicamente (cooldown 30s)\n` +
    `!rankinfo - Ver información de todos los rangos`,
    p,
  );
};

const showDiscord = (p: PlayerAugmented) => {
  sendMessage(`Discord: discord.gg/zupRtBMUjb`);
};

const bb = (p: PlayerAugmented) => {
  room.kickPlayer(
    p.id,
    "Bye!\nJoin our Discord:\ndiscord.gg/zupRtBMUjb",
    false,
  );
};

const script = (p: PlayerAugmented) => {
  // If you did not change this line, thank you!
  sendMessage("JJRS is Open Source. Full Script: github.com/jakjus/jjrs", p);
};

const showVersion = (p: PlayerAugmented) => {
  // If you did not change this line, thank you!
  sendMessage(`JJRS v${version}. Full Script: github.com/jakjus/jjrs`, p);
};

// !rank - Private message with rank info
const showRank = async (p: PlayerAugmented) => {
  try {
    const playerData = await db.get(
      "SELECT elo, rank, is_classified, ranked_matches_played, in_promotion, in_demotion, promotion_wins, promotion_matches, demotion_wins, demotion_matches FROM players WHERE auth = ?",
      [p.auth]
    );
    
    if (!playerData) {
      sendMessage("No se encontraron datos del jugador.", p);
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
    } else {
      // Classified player
      const rank = currentRank || "Bronce";
      message += `Rango: ${rank}\n`;
      message += `ELO: ${elo}\n`;
      
      // Show promotion/demotion status
      if (playerData.in_promotion === 1) {
        const promotionWins = playerData.promotion_wins || 0;
        const promotionMatches = playerData.promotion_matches || 0;
        const nextRank = getNextRank(rank);
        const nextRankConfig = await getRankConfig(nextRank || "");
        const winsRequired = nextRankConfig?.promotion_wins_required || 3;
        const matchesRequired = nextRankConfig?.promotion_matches || 6;
        message += `\n🎯 En Promoción a ${nextRank}\n`;
        message += `Progreso: ${promotionWins}/${matchesRequired} victorias (${promotionMatches}/${matchesRequired} partidos)`;
      } else if (playerData.in_demotion === 1) {
        const demotionWins = playerData.demotion_wins || 0;
        const demotionMatches = playerData.demotion_matches || 0;
        const rankConfig = await getRankConfig(rank);
        const winsRequired = rankConfig?.demotion_wins_required || 3;
        const matchesRequired = rankConfig?.demotion_matches || 6;
        message += `\n⚠️ En Riesgo de Descenso\n`;
        message += `Progreso: ${demotionWins}/${matchesRequired} victorias (${demotionMatches}/${matchesRequired} partidos)`;
        message += `\nNecesitas ${winsRequired}/${matchesRequired} victorias para evitar el descenso..`;
      } else {
        // Show ELO needed for next rank
        const nextRank = getNextRank(rank);
        if (nextRank) {
          const nextRankConfig = await getRankConfig(nextRank);
          const minElo = nextRankConfig?.min_elo || 0;
          const eloNeeded = minElo - elo;
          if (eloNeeded > 0) {
            message += `\nELO necesario para ${nextRank}: +${eloNeeded}`;
          } else {
            message += `\n🎯 ¡Eres elegible para promoción a ${nextRank}!`;
          }
        } else {
          message += `\n🏆 ¡Estás en el rango más alto!`;
        }
      }
    }
    
    message += `\n━━━━━━━━━━━━━━━━━━━━━━━━`;
    
    sendMessage(message, p);
  } catch (e) {
    console.log("Error showing rank:", e);
    sendMessage("Error al obtener información de rango.", p);
  }
};

// !showrank - Public message with cooldown
const showRankPublic = async (p: PlayerAugmented) => {
  try {
    const now = Date.now();
    const lastUse = showRankCooldowns.get(p.auth);
    
    if (lastUse && now - lastUse < SHOWRANK_COOLDOWN_MS) {
      const remainingSeconds = Math.ceil((SHOWRANK_COOLDOWN_MS - (now - lastUse)) / 1000);
      sendMessage(`⏱️ Espera ${remainingSeconds} segundos antes de usar !showrank nuevamente.`, p);
      return;
    }
    
    // Update cooldown
    showRankCooldowns.set(p.auth, now);
    
    const playerData = await db.get(
      "SELECT elo, rank, is_classified, ranked_matches_played FROM players WHERE auth = ?",
      [p.auth]
    );
    
    if (!playerData) {
      sendMessage(`${p.name}: No se encontraron datos.`);
      return;
    }
    
    const elo = playerData.elo || 1000;
    const classified = playerData.is_classified === 1;
    
    if (!classified) {
      const matchesPlayed = playerData.ranked_matches_played || 0;
      sendMessage(`${p.name}: Unranked (${matchesPlayed}/20) - ELO: ${elo}`);
    } else {
      const rank = playerData.rank || "Bronce";
      sendMessage(`${p.name}: ${rank} - ELO: ${elo}`);
    }
  } catch (e) {
    console.log("Error showing public rank:", e);
    sendMessage("Error al obtener información de rango.", p);
  }
};

// !rankinfo - Show all ranks and ELO requirements
const showRankInfo = async (p: PlayerAugmented) => {
  try {
    const ranks = await db.all(
      "SELECT rank, min_elo, max_elo, promotion_wins_required, promotion_matches, demotion_wins_required, demotion_matches FROM rank_config ORDER BY min_elo ASC"
    );
    
    if (!ranks || ranks.length === 0) {
      sendMessage("No se encontró información de rangos.", p);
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
      } else {
        message += `   ELO: ${minElo}+\n`;
      }
      
      if (promotionWins > 0) {
        message += `   Promoción: ${promotionWins}/${promotionMatches} victorias\n`;
      } else {
        message += `   (Rango inicial)\n`;
      }
      
      message += `   Descenso: ${demotionWins}/${demotionMatches} victorias para evitar el descenso.\n`;
      message += `\n`;
    }
    
    message += `━━━━━━━━━━━━━━━━━━━━━━━━`;
    
    sendMessage(message, p);
  } catch (e) {
    console.log("Error showing rank info:", e);
    sendMessage("Error al obtener información de rangos.", p);
  }
};
