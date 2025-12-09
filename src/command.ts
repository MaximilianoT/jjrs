import { sendMessage } from "./message";
import * as fs from "fs";
import { room, PlayerAugmented, version, db, players } from "../index";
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
import { redeemCode, getCoins, createCode, codeTiers, grantVIP, updatePlayerNameWithVIP, purchaseKick, purchaseMute, purchaseKickSilver, purchaseMuteSilver, purchaseVIP, coinCosts } from "./vip";
import { getPlayerStats } from "./db";

export const isCommand = (msg: string) => msg.trim().startsWith("!");
export const handleCommand = (p: PlayerAugmented, msg: string) => {
  let commandText = msg.trim().slice(1);
  let commandName = commandText.split(" ")[0];
  let commandArgs = commandText.split(" ").slice(1);
  
  // Only log VIP/coins related commands
  const vipCoinsCommands = ['code', 'gencode', 'givevip', 'buy', 'coins', 'vip'];
  const shouldLog = vipCoinsCommands.includes(commandName.toLowerCase());
  
  if (shouldLog) {
    console.log(`[handleCommand] Called by ${p.name} (id: ${p.id})`);
    console.log(`[handleCommand] Command: ${commandName}, Args: ${JSON.stringify(commandArgs)}`);
  }
  
  if (commands[commandName]) {
    if (shouldLog) {
      console.log(`[handleCommand] Command ${commandName} found, executing...`);
    }
    try {
      const result = commands[commandName](p, commandArgs);
      // Handle async commands (like generateCodeCommand)
      if (result && typeof result === 'object' && 'then' in result) {
        (result as Promise<void>).catch((e) => {
          if (shouldLog) {
            console.log(`[handleCommand] Error in command ${commandName}:`, e);
          }
        });
      }
    } catch (e) {
      if (shouldLog) {
        console.log(`[handleCommand] Error in command ${commandName}:`, e);
      }
    }
  } else {
    // Only log if it's a VIP/coins command that wasn't found
    if (shouldLog) {
      console.log(`[handleCommand] Command ${commandName} NOT FOUND in commands object`);
    }
  }
};

type commandFunc = (p: PlayerAugmented, args: Array<string>) => void | Promise<void>;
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
  code: (p, args) => {
    console.log(`[command] code command registered and called`);
    return redeemCodeCommand(p, args);
  },
  gencode: (p, args) => {
    console.log(`[command] gencode command registered and called`);
    return generateCodeCommand(p, args);
  },
  coins: (p) => showCoins(p),
  stats: (p) => showStats(p),
  buy: (p, args) => buyCommand(p, args),
  adminhelp: (p) => showAdminHelp(p),
  givevip: (p, args) => giveVIPCommand(p, args),
};

// Cooldown system for !showrank (30 seconds)
const showRankCooldowns = new Map<string, number>();
const SHOWRANK_COOLDOWN_MS = 30000; // 30 seconds

const adminLogin = (p: PlayerAugmented, args: string[]) => {
  if (args.length < 1) {
    return; // Silent - don't reveal command exists
  }
  if (args[0] === adminPass) {
    room.setPlayerAdmin(p.id, true);
    sendMessage("Login exitoso.", p);
  }
  // Silent on incorrect password - don't reveal command exists
};

const rs = (p: PlayerAugmented) => {
  if (!room.getPlayer(p.id).admin) {
    return; // Silent - don't reveal command exists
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
  // Filter out admin-only commands from help
  const adminCommands = ['admin', 'adminhelp', 'gencode', 'givevip', 'rs'];
  const publicCommands = Object.keys(commands)
    .filter((k) => !adminCommands.includes(k))
    .map((k) => "!" + k)
    .join(", ");
  sendMessage(
    `${config.roomName}. Commands: ${publicCommands}`,
    p,
  );
  sendMessage(
    `\n📊 Rank Commands:\n` +
    `!rank - Ver tu información de rango (privado)\n` +
    `!showrank - Mostrar tu rango públicamente (cooldown 30s)\n` +
    `!rankinfo - Ver información de todos los rangos`,
    p,
  );
  sendMessage(
    `\n💰 Coin Commands:\n` +
    `!coins - Ver tu balance de monedas\n` +
    `!code <código> - Canjear un código de monedas\n` +
    `!buy <tipo> [id] - Comprar items con monedas\n` +
    `   Tipos: kick, mute, kicksilver, mutesilver, vip\n` +
    `   Ejemplo: !buy kick 0 (expulsa al jugador con ID 0)`,
    p,
  );
  sendMessage(
    `\n📊 Stats Commands:\n` +
    `!stats - Ver tus estadísticas (goles, asistencias, tarjetas, partidos)`,
    p,
  );
};

const showAdminHelp = (p: PlayerAugmented) => {
  const isAdmin = room.getPlayer(p.id)?.admin || false;
  
  if (!isAdmin) {
    return; // Silent - don't reveal command exists
  }
  
  sendMessage(
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `🔐 Comandos de Administrador\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    p
  );
  
    sendMessage(
    `!admin <contraseña> - Iniciar sesión como administrador\n` +
    `!rs - Cambiar el mapa a JJRS\n` +
    `!gencode <cantidad> - Generar código de monedas\n` +
    `   Ejemplos: !gencode 1000, !gencode tier2, !gencode t5\n` +
    `!givevip <id> <días> - Otorgar VIP a un jugador\n` +
    `   Ejemplo: !givevip 0 7 (da 7 días de VIP al jugador con ID 0)`,
    p
  );
  
  sendMessage(
    `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
    p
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

// !coins - Show player's coin balance
const showCoins = async (p: PlayerAugmented) => {
  try {
    if (!p.auth) {
      sendMessage("❌ No se pudo obtener tu información de autenticación.", p);
      return;
    }
    
    const balance = await getCoins(p.auth);
    sendMessage(`💰 Tu balance de monedas: ${balance}`, p);
  } catch (e) {
    console.log("Error showing coins:", e);
    sendMessage("❌ Error al obtener tu balance de monedas.", p);
  }
};

// !buy - Purchase items with coins
const buyCommand = async (p: PlayerAugmented, args: string[]) => {
  if (!p.auth) {
    sendMessage("❌ No se pudo obtener tu información de autenticación.", p);
    return;
  }
  
  if (args.length < 1) {
    sendMessage("❌ Uso: !buy <tipo> [player_id]", p);
    sendMessage(
      `   Tipos disponibles:\n` +
      `   !buy kick <id> - Expulsar jugador Bronce (${coinCosts.kick} monedas)\n` +
      `   !buy mute <id> - Silenciar jugador Bronce (${coinCosts.mute} monedas)\n` +
      `   !buy kicksilver <id> - Expulsar jugador Plata (${coinCosts.kicksilver} monedas)\n` +
      `   !buy mutesilver <id> - Silenciar jugador Plata (${coinCosts.mutesilver} monedas)\n` +
      `   !buy vip - Comprar VIP por 7 días (${coinCosts.vip} monedas)`,
      p
    );
    return;
  }
  
  const purchaseType = args[0].toLowerCase();
  
  try {
    let result: { success: boolean; message: string };
    
    switch (purchaseType) {
      case "kick":
        if (args.length < 2) {
          sendMessage("❌ Uso: !buy kick <player_id>", p);
          sendMessage(`   Costo: ${coinCosts.kick} monedas`, p);
          return;
        }
        const kickPlayerId = parseInt(args[1]);
        if (isNaN(kickPlayerId)) {
          sendMessage("❌ ID de jugador inválido.", p);
          return;
        }
        result = await purchaseKick(p.auth, kickPlayerId);
        break;
        
      case "mute":
        if (args.length < 2) {
          sendMessage("❌ Uso: !buy mute <player_id>", p);
          sendMessage(`   Costo: ${coinCosts.mute} monedas`, p);
          return;
        }
        const mutePlayerId = parseInt(args[1]);
        if (isNaN(mutePlayerId)) {
          sendMessage("❌ ID de jugador inválido.", p);
          return;
        }
        result = await purchaseMute(p.auth, mutePlayerId);
        break;
        
      case "kicksilver":
        if (args.length < 2) {
          sendMessage("❌ Uso: !buy kicksilver <player_id>", p);
          sendMessage(`   Costo: ${coinCosts.kicksilver} monedas`, p);
          return;
        }
        const kickSilverPlayerId = parseInt(args[1]);
        if (isNaN(kickSilverPlayerId)) {
          sendMessage("❌ ID de jugador inválido.", p);
          return;
        }
        result = await purchaseKickSilver(p.auth, kickSilverPlayerId);
        break;
        
      case "mutesilver":
        if (args.length < 2) {
          sendMessage("❌ Uso: !buy mutesilver <player_id>", p);
          sendMessage(`   Costo: ${coinCosts.mutesilver} monedas`, p);
          return;
        }
        const muteSilverPlayerId = parseInt(args[1]);
        if (isNaN(muteSilverPlayerId)) {
          sendMessage("❌ ID de jugador inválido.", p);
          return;
        }
        result = await purchaseMuteSilver(p.auth, muteSilverPlayerId);
        break;
        
      case "vip":
        result = await purchaseVIP(p.auth);
        break;
        
      default:
        sendMessage("❌ Tipo de compra inválido.", p);
        sendMessage(
          `   Tipos disponibles: kick, mute, kicksilver, mutesilver, vip`,
          p
        );
        return;
    }
    
    // Send result message
    if (result.success) {
      sendMessage(`✅ ${result.message}`, p);
    } else {
      sendMessage(`❌ ${result.message}`, p);
    }
  } catch (e) {
    console.log("Error in buyCommand:", e);
    sendMessage("❌ Error al procesar la compra.", p);
  }
};

// !stats - Show player statistics
const showStats = async (p: PlayerAugmented) => {
  try {
    if (!p.auth) {
      sendMessage("❌ No se pudo obtener tu información de autenticación.", p);
      return;
    }
    
    const stats = await getPlayerStats(p.auth);
    
    if (!stats) {
      sendMessage("❌ No se pudieron obtener tus estadísticas.", p);
      return;
    }
    
    const totalMatches = stats.matchesWon + stats.matchesLost;
    const winRate = totalMatches > 0 ? ((stats.matchesWon / totalMatches) * 100).toFixed(1) : "0.0";
    
    // One-line format: ⚽5 🚫1 🎯3 | 🟨2 🟥0 | 🏆10W-5L (66.7%)
    const statsLine = `⚽${stats.goals} 🚫${stats.ownGoals} 🎯${stats.assists} | 🟨${stats.yellowCards} 🟥${stats.redCards} | 🏆${stats.matchesWon}W-${stats.matchesLost}L (${winRate}%)`;
    
    sendMessage(`📊 ${p.name}: ${statsLine}`, p);
  } catch (e) {
    console.log("Error showing stats:", e);
    sendMessage("❌ Error al obtener tus estadísticas.", p);
  }
};

// !rank - Private message with rank info
const showRank = async (p: PlayerAugmented) => {
  try {
    const playerData = await db.get(
      "SELECT elo, rank, is_classified, ranked_matches_played, in_promotion, in_demotion, promotion_wins, promotion_matches, demotion_wins, demotion_matches FROM players WHERE auth = ?",
      [p.auth]
    );
    
    if (!playerData) {
      return; // Silent - no error message
    }
    
    const elo = playerData.elo || 1100;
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
    // Silent - no error message to user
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
      return; // Silent - no error message
    }
    
    const elo = playerData.elo || 1100;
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
    // Silent - no error message to user
  }
};

const generateCodeCommand = async (p: PlayerAugmented, args: string[]) => {
  console.log(`[gencode] Command called by ${p.name} (id: ${p.id})`);
  const player = room.getPlayer(p.id);
  const isAdmin = player?.admin || false;
  console.log(`[gencode] Player admin status: ${isAdmin}`);
  
  if (!isAdmin) {
    console.log(`[gencode] Access denied - not admin`);
    return; // Silent - don't reveal command exists
  }
  
  if (args.length < 1) {
    console.log(`[gencode] No arguments provided`);
    sendMessage("❌ Uso: !gencode <cantidad> o !gencode tier2/tier5", p);
    sendMessage("   Ejemplos: !gencode 1000, !gencode tier2, !gencode t5", p);
    return;
  }
  
  console.log(`[gencode] Arguments: ${JSON.stringify(args)}`);
  
  try {
    let coins: number;
    const arg = args[0].toLowerCase();
    
    // Check for tier shortcuts
    if (arg === "tier2" || arg === "t2") {
      coins = codeTiers.tier2usd;
    } else if (arg === "tier5" || arg === "t5") {
      coins = codeTiers.tier5usd;
    } else {
      // Try to parse as number
      coins = parseInt(arg);
      if (isNaN(coins) || coins <= 0) {
        sendMessage(`❌ Cantidad inválida: "${args[0]}"`, p);
        sendMessage("   Usa un número positivo o tier2/tier5", p);
        return;
      }
    }
    
    console.log(`[gencode] Creating code with ${coins} coins`);
    const code = await createCode(coins);
    console.log(`[gencode] Code created successfully: ${code}`);
    sendMessage(`✅ Código generado exitosamente:`, p);
    sendMessage(`   Código: ${code}`, p);
    sendMessage(`   Monedas: ${coins}`, p);
  } catch (e) {
    console.log("[gencode] Error generating code:", e);
    const errorMessage = e instanceof Error ? e.message : String(e);
    console.log(`[gencode] Error message: ${errorMessage}`);
    sendMessage(`❌ Error al generar el código: ${errorMessage}`, p);
    sendMessage("   Revisa los logs del servidor para más detalles.", p);
  }
};

// !code - Redeem a code for coins
const redeemCodeCommand = async (p: PlayerAugmented, args: string[]) => {
  console.log(`[code] Command called by ${p.name} (id: ${p.id}, auth: ${p.auth})`);
  
  if (args.length < 1) {
    console.log(`[code] No arguments provided`);
    return; // Silent - don't reveal usage
  }
  
  const code = args[0];
  console.log(`[code] Attempting to redeem code: ${code}`);
  
  try {
    const result = await redeemCode(p.auth, code);
    console.log(`[code] Redemption result:`, result);
    
    // Only send message on success - silent on error
    if (result.success) {
      const newBalance = await getCoins(p.auth);
      console.log(`[code] New balance: ${newBalance}`);
      sendMessage(`${result.message} Tu balance actual: ${newBalance} monedas.`, p);
    } else {
      console.log(`[code] Redemption failed: ${result.message}`);
      // Show error message to user (changed from silent)
      sendMessage(`❌ ${result.message}`, p);
    }
  } catch (e) {
    console.log(`[code] Error in redeemCodeCommand:`, e);
    sendMessage(`❌ Error al canjear el código. Revisa los logs.`, p);
  }
};

const showRankInfo = async (p: PlayerAugmented) => {
  try {
    const ranks = await db.all(
      "SELECT rank, min_elo, max_elo, promotion_wins_required, promotion_matches, demotion_wins_required, demotion_matches FROM rank_config ORDER BY min_elo ASC"
    );
    
    if (!ranks || ranks.length === 0) {
      return; // Silent - no error message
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
    // Silent - no error message to user
  }
};

// !givevip - Grant VIP status to a player (admin only)
const giveVIPCommand = async (p: PlayerAugmented, args: string[]) => {
  if (!room.getPlayer(p.id)?.admin) {
    return; // Silent - don't reveal command exists
  }
  
  if (args.length < 2) {
    sendMessage("❌ Uso: !givevip <id> <días>", p);
    sendMessage("   Ejemplo: !givevip 0 7 (da 7 días de VIP al jugador con ID 0)", p);
    return;
  }
  
  try {
    const playerId = parseInt(args[0]);
    const days = parseInt(args[1]);
    
    if (isNaN(playerId) || isNaN(days) || days <= 0) {
      sendMessage("❌ ID o días inválidos. Usa números positivos.", p);
      return;
    }
    
    // Get player from room
    const targetPlayer = room.getPlayer(playerId);
    if (!targetPlayer) {
      sendMessage(`❌ No se encontró un jugador con ID ${playerId}`, p);
      return;
    }
    
    // Get player's auth from PlayerAugmented array
    const targetPlayerAug = players.find(pp => pp.id === playerId);
    if (!targetPlayerAug || !targetPlayerAug.auth) {
      sendMessage(`❌ No se pudo obtener la información del jugador ${targetPlayer.name}`, p);
      return;
    }
    
    // Grant VIP
    await grantVIP(targetPlayerAug.auth, days, 0); // 0 coins spent since it's admin-granted
    
    // Update player name with VIP star
    await updatePlayerNameWithVIP(playerId, targetPlayerAug.auth);
    
    sendMessage(`✅ VIP otorgado exitosamente a ${targetPlayer.name}`, p);
    sendMessage(`   Duración: ${days} día${days !== 1 ? 's' : ''}`, p);
    
    // Notify the target player if they're online
    sendMessage(`🎉 ¡Has recibido ${days} día${days !== 1 ? 's' : ''} de VIP!`, targetPlayerAug);
    
  } catch (e) {
    console.log("Error granting VIP:", e);
    const errorMessage = e instanceof Error ? e.message : String(e);
    sendMessage(`❌ Error al otorgar VIP: ${errorMessage}`, p);
  }
};
