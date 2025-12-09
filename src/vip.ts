import { db, room, players } from "../index";
import { getRankFromElo } from "./rank";

// Coin costs for purchases
export const coinCosts = {
  kick: 100,        // Kick Bronce non-VIP player (ELO <1130)
  mute: 50,         // Mute Bronce non-VIP player (ELO <1130)
  kicksilver: 200,  // Kick Plata non-VIP player (ELO 1130-1310)
  mutesilver: 100,  // Mute Plata non-VIP player (ELO 1130-1310)
  vip: 500,         // 7 days VIP status
};

// Code tiers
export const codeTiers = {
  tier2usd: 750,    // $2 USD = 750 coins
  tier5usd: 2000,   // $5 USD = 2000 coins
};

/**
 * Get the current coin balance for a player
 */
export const getCoins = async (auth: string): Promise<number> => {
  try {
    const player = await db.get("SELECT coins FROM players WHERE auth = ?", [auth]);
    return player?.coins || 0;
  } catch (e) {
    console.log("Error getting coins:", e);
    return 0;
  }
};

/**
 * Add coins to a player's account
 */
export const addCoins = async (auth: string, amount: number): Promise<void> => {
  try {
    await db.run("UPDATE players SET coins = coins + ? WHERE auth = ?", [amount, auth]);
  } catch (e) {
    console.log("Error adding coins:", e);
    throw e;
  }
};

/**
 * Spend coins from a player's account
 * Returns true if successful, false if insufficient coins
 */
export const spendCoins = async (auth: string, amount: number): Promise<boolean> => {
  try {
    const currentCoins = await getCoins(auth);
    if (currentCoins < amount) {
      return false;
    }
    await db.run("UPDATE players SET coins = coins - ? WHERE auth = ?", [amount, auth]);
    return true;
  } catch (e) {
    console.log("Error spending coins:", e);
    return false;
  }
};

/**
 * Check if a player currently has VIP status
 */
export const isVIP = async (auth: string): Promise<boolean> => {
  try {
    const player = await db.get("SELECT vip_until FROM players WHERE auth = ?", [auth]);
    if (!player || !player.vip_until) {
      return false;
    }
    const now = new Date().getTime();
    return player.vip_until > now;
  } catch (e) {
    console.log("Error checking VIP status:", e);
    return false;
  }
};

/**
 * Get VIP expiry timestamp for a player
 * Returns null if not VIP
 */
export const getVIPExpiry = async (auth: string): Promise<number | null> => {
  try {
    const player = await db.get("SELECT vip_until FROM players WHERE auth = ?", [auth]);
    if (!player || !player.vip_until) {
      return null;
    }
    const now = new Date().getTime();
    if (player.vip_until <= now) {
      return null; // Expired
    }
    return player.vip_until;
  } catch (e) {
    console.log("Error getting VIP expiry:", e);
    return null;
  }
};

/**
 * Grant VIP status to a player for a specified number of days
 * If player already has VIP, extends from current expiry date
 */
export const grantVIP = async (auth: string, days: number, coinsSpent: number = 0): Promise<void> => {
  try {
    const now = new Date().getTime();
    const daysInMs = days * 24 * 60 * 60 * 1000;
    
    // Check if player already has active VIP
    const currentExpiry = await getVIPExpiry(auth);
    
    let newExpiry: number;
    if (currentExpiry && currentExpiry > now) {
      // Extend from current expiry
      newExpiry = currentExpiry + daysInMs;
    } else {
      // Start from now
      newExpiry = now + daysInMs;
    }
    
    await db.run("UPDATE players SET vip_until = ? WHERE auth = ?", [newExpiry, auth]);
    
    // Record VIP purchase for tracking (only if coins were spent)
    if (coinsSpent > 0) {
      await db.run(
        "INSERT INTO vip_purchases (player_auth, coins_spent, vip_days, vip_until, purchased_at) VALUES (?, ?, ?, ?, ?)",
        [auth, coinsSpent, days, newExpiry, now]
      );
    }
  } catch (e) {
    console.log("Error granting VIP:", e);
    throw e;
  }
};

/**
 * Check and expire VIP status for all players
 * Should be run periodically (e.g., every minute or on game tick)
 */
export const checkAndExpireVIP = async (): Promise<void> => {
  try {
    const now = new Date().getTime();
    // VIP status is checked dynamically in isVIP(), but we can clean up expired entries
    // For now, we'll just leave expired timestamps (they're checked dynamically)
    // This function can be used for logging or notifications if needed
  } catch (e) {
    console.log("Error checking VIP expiry:", e);
  }
};

/**
 * Check if a player has VIP immunity (can't be kicked/muted)
 */
export const hasVIPImmunity = async (auth: string): Promise<boolean> => {
  return await isVIP(auth);
};

/**
 * Format VIP expiry date for display
 */
export const formatVIPExpiry = (timestamp: number): string => {
  const date = new Date(timestamp);
  return date.toLocaleString();
};

/**
 * Get player's ELO from database
 */
const getPlayerElo = async (auth: string): Promise<number | null> => {
  try {
    const player = await db.get("SELECT elo FROM players WHERE auth = ?", [auth]);
    return player?.elo || null;
  } catch (e) {
    console.log("Error getting player ELO:", e);
    return null;
  }
};

/**
 * Purchase kick for Bronce player (<1130 ELO)
 * Returns: { success: boolean, message: string }
 */
export const purchaseKick = async (buyerAuth: string, targetPlayerId: number): Promise<{ success: boolean; message: string }> => {
  try {
    // Get target player
    const targetPlayer = room.getPlayer(targetPlayerId);
    if (!targetPlayer || !targetPlayer.auth) {
      return { success: false, message: "Jugador no encontrado." };
    }
    
    // Check if buyer has enough coins
    const buyerCoins = await getCoins(buyerAuth);
    if (buyerCoins < coinCosts.kick) {
      return { success: false, message: `No tienes suficientes monedas. Necesitas ${coinCosts.kick} monedas.` };
    }
    
    // Check if target is admin
    if (targetPlayer.admin) {
      return { success: false, message: "No puedes expulsar a un administrador." };
    }
    
    // Check if target has VIP immunity
    const targetHasVIP = await hasVIPImmunity(targetPlayer.auth);
    if (targetHasVIP) {
      return { success: false, message: "No puedes expulsar a un jugador VIP." };
    }
    
    // Check target's ELO (must be <1130 for Bronce)
    const targetElo = await getPlayerElo(targetPlayer.auth);
    if (targetElo === null) {
      return { success: false, message: "No se pudo obtener la información del jugador objetivo." };
    }
    
    if (targetElo >= 1130) {
      return { success: false, message: "Solo puedes expulsar jugadores de rango Bronce (ELO <1130)." };
    }
    
    // Spend coins
    const coinsSpent = await spendCoins(buyerAuth, coinCosts.kick);
    if (!coinsSpent) {
      return { success: false, message: "Error al gastar monedas." };
    }
    
    // Kick the player
    room.kickPlayer(targetPlayerId, "Expulsado por otro jugador", false);
    
    return { success: true, message: `${targetPlayer.name} ha sido expulsado.` };
  } catch (e) {
    console.log("Error in purchaseKick:", e);
    return { success: false, message: "Error al procesar la compra." };
  }
};

/**
 * Purchase mute for Bronce player (<1130 ELO)
 * Returns: { success: boolean, message: string }
 */
export const purchaseMute = async (buyerAuth: string, targetPlayerId: number): Promise<{ success: boolean; message: string }> => {
  try {
    // Get target player
    const targetPlayer = room.getPlayer(targetPlayerId);
    if (!targetPlayer || !targetPlayer.auth) {
      return { success: false, message: "Jugador no encontrado." };
    }
    
    // Check if buyer has enough coins
    const buyerCoins = await getCoins(buyerAuth);
    if (buyerCoins < coinCosts.mute) {
      return { success: false, message: `No tienes suficientes monedas. Necesitas ${coinCosts.mute} monedas.` };
    }
    
    // Check if target is admin
    if (targetPlayer.admin) {
      return { success: false, message: "No puedes silenciar a un administrador." };
    }
    
    // Check if target has VIP immunity
    const targetHasVIP = await hasVIPImmunity(targetPlayer.auth);
    if (targetHasVIP) {
      return { success: false, message: "No puedes silenciar a un jugador VIP." };
    }
    
    // Check target's ELO (must be <1130 for Bronce)
    const targetElo = await getPlayerElo(targetPlayer.auth);
    if (targetElo === null) {
      return { success: false, message: "No se pudo obtener la información del jugador objetivo." };
    }
    
    if (targetElo >= 1130) {
      return { success: false, message: "Solo puedes silenciar jugadores de rango Bronce (ELO <1130)." };
    }
    
    // Spend coins
    const coinsSpent = await spendCoins(buyerAuth, coinCosts.mute);
    if (!coinsSpent) {
      return { success: false, message: "Error al gastar monedas." };
    }
    
    // Mute the player (5 minutes)
    const targetPlayerAug = players.find(p => p.id === targetPlayerId);
    if (targetPlayerAug) {
      targetPlayerAug.mutedUntil = new Date().getTime() + (5 * 60 * 1000); // 5 minutes mute
    }
    
    return { success: true, message: `${targetPlayer.name} ha sido silenciado por 5 minutos.` };
  } catch (e) {
    console.log("Error in purchaseMute:", e);
    return { success: false, message: "Error al procesar la compra." };
  }
};

/**
 * Purchase kick for Plata player (1130-1310 ELO)
 * Returns: { success: boolean, message: string }
 */
export const purchaseKickSilver = async (buyerAuth: string, targetPlayerId: number): Promise<{ success: boolean; message: string }> => {
  try {
    // Get target player
    const targetPlayer = room.getPlayer(targetPlayerId);
    if (!targetPlayer || !targetPlayer.auth) {
      return { success: false, message: "Jugador no encontrado." };
    }
    
    // Check if buyer has enough coins
    const buyerCoins = await getCoins(buyerAuth);
    if (buyerCoins < coinCosts.kicksilver) {
      return { success: false, message: `No tienes suficientes monedas. Necesitas ${coinCosts.kicksilver} monedas.` };
    }
    
    // Check if target is admin
    if (targetPlayer.admin) {
      return { success: false, message: "No puedes expulsar a un administrador." };
    }
    
    // Check if target has VIP immunity
    const targetHasVIP = await hasVIPImmunity(targetPlayer.auth);
    if (targetHasVIP) {
      return { success: false, message: "No puedes expulsar a un jugador VIP." };
    }
    
    // Check target's ELO (must be 1130-1310 for Plata)
    const targetElo = await getPlayerElo(targetPlayer.auth);
    if (targetElo === null) {
      return { success: false, message: "No se pudo obtener la información del jugador objetivo." };
    }
    
    if (targetElo < 1130 || targetElo >= 1310) {
      return { success: false, message: "Solo puedes expulsar jugadores de rango Plata (ELO 1130-1310)." };
    }
    
    // Spend coins
    const coinsSpent = await spendCoins(buyerAuth, coinCosts.kicksilver);
    if (!coinsSpent) {
      return { success: false, message: "Error al gastar monedas." };
    }
    
    // Kick the player
    room.kickPlayer(targetPlayerId, "Expulsado por otro jugador", false);
    
    return { success: true, message: `${targetPlayer.name} ha sido expulsado.` };
  } catch (e) {
    console.log("Error in purchaseKickSilver:", e);
    return { success: false, message: "Error al procesar la compra." };
  }
};

/**
 * Purchase mute for Plata player (1130-1310 ELO)
 * Returns: { success: boolean, message: string }
 */
export const purchaseMuteSilver = async (buyerAuth: string, targetPlayerId: number): Promise<{ success: boolean; message: string }> => {
  try {
    // Get target player
    const targetPlayer = room.getPlayer(targetPlayerId);
    if (!targetPlayer || !targetPlayer.auth) {
      return { success: false, message: "Jugador no encontrado." };
    }
    
    // Check if buyer has enough coins
    const buyerCoins = await getCoins(buyerAuth);
    if (buyerCoins < coinCosts.mutesilver) {
      return { success: false, message: `No tienes suficientes monedas. Necesitas ${coinCosts.mutesilver} monedas.` };
    }
    
    // Check if target is admin
    if (targetPlayer.admin) {
      return { success: false, message: "No puedes silenciar a un administrador." };
    }
    
    // Check if target has VIP immunity
    const targetHasVIP = await hasVIPImmunity(targetPlayer.auth);
    if (targetHasVIP) {
      return { success: false, message: "No puedes silenciar a un jugador VIP." };
    }
    
    // Check target's ELO (must be 1130-1310 for Plata)
    const targetElo = await getPlayerElo(targetPlayer.auth);
    if (targetElo === null) {
      return { success: false, message: "No se pudo obtener la información del jugador objetivo." };
    }
    
    if (targetElo < 1130 || targetElo >= 1310) {
      return { success: false, message: "Solo puedes silenciar jugadores de rango Plata (ELO 1130-1310)." };
    }
    
    // Spend coins
    const coinsSpent = await spendCoins(buyerAuth, coinCosts.mutesilver);
    if (!coinsSpent) {
      return { success: false, message: "Error al gastar monedas." };
    }
    
    // Mute the player (5 minutes)
    const targetPlayerAug = players.find(p => p.id === targetPlayerId);
    if (targetPlayerAug) {
      targetPlayerAug.mutedUntil = new Date().getTime() + (5 * 60 * 1000); // 5 minutes mute
    }
    
    return { success: true, message: `${targetPlayer.name} ha sido silenciado por 5 minutos.` };
  } catch (e) {
    console.log("Error in purchaseMuteSilver:", e);
    return { success: false, message: "Error al procesar la compra." };
  }
};

/**
 * Purchase VIP status (7 days)
 * Returns: { success: boolean, message: string }
 */
export const purchaseVIP = async (buyerAuth: string): Promise<{ success: boolean; message: string }> => {
  try {
    // Check if buyer has enough coins
    const buyerCoins = await getCoins(buyerAuth);
    if (buyerCoins < coinCosts.vip) {
      return { success: false, message: `No tienes suficientes monedas. Necesitas ${coinCosts.vip} monedas.` };
    }
    
    // Check if player already has VIP
    const alreadyVIP = await isVIP(buyerAuth);
    if (alreadyVIP) {
      const expiry = await getVIPExpiry(buyerAuth);
      const expiryDate = expiry ? formatVIPExpiry(expiry) : "desconocida";
      return { success: false, message: `Ya tienes VIP activo hasta ${expiryDate}. Debes esperar a que expire para comprar nuevamente.` };
    }
    
    // Spend coins
    const coinsSpent = await spendCoins(buyerAuth, coinCosts.vip);
    if (!coinsSpent) {
      return { success: false, message: "Error al gastar monedas." };
    }
    
    // Grant VIP (7 days)
    await grantVIP(buyerAuth, 7, coinCosts.vip);
    
    // Update player name with VIP star
    const buyerPlayer = players.find(p => p.auth === buyerAuth);
    if (buyerPlayer) {
      await updatePlayerNameWithVIP(buyerPlayer.id, buyerAuth);
    }
    
    return { success: true, message: "¡VIP otorgado exitosamente! Duración: 7 días." };
  } catch (e) {
    console.log("Error in purchaseVIP:", e);
    return { success: false, message: "Error al procesar la compra." };
  }
};

/**
 * Generate a random code string
 */
const generateCode = (length: number = 12): string => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Excluding similar looking chars (0/O, 1/I)
  let code = "";
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

/**
 * Create a new code in the database
 */
export const createCode = async (coins: number, expiresAt?: number): Promise<string> => {
  try {
    // Check if codes table exists
    if (!db) {
      throw new Error("Database not initialized");
    }
    
    let code: string = "";
    let exists = true;
    let attempts = 0;
    const maxAttempts = 10;
    
    // Generate unique code
    while (exists && attempts < maxAttempts) {
      code = generateCode();
      try {
        const existing = await db.get("SELECT id FROM codes WHERE code = ?", [code]);
        exists = !!existing;
      } catch (tableError: any) {
        // If table doesn't exist, throw a more helpful error
        if (tableError.message && tableError.message.includes("no such table")) {
          throw new Error("Codes table does not exist. Run database migrations first.");
        }
        throw tableError;
      }
      attempts++;
    }
    
    if (attempts >= maxAttempts || !code) {
      throw new Error("Failed to generate unique code after multiple attempts");
    }
    
    const now = new Date().getTime();
    console.log(`[createCode] Inserting code into database: code=${code}, coins=${coins}, now=${now}`);
    
    // Check database connection
    if (!db) {
      throw new Error("Database connection is null");
    }
    
    try {
      const result = await db.run(
        "INSERT INTO codes (code, coins, used, created_at, expires_at) VALUES (?, ?, 0, ?, ?)",
        [code, coins, now, expiresAt || null]
      );
      
      console.log(`[createCode] Insert result:`, result);
      console.log(`[createCode] Last insert ID:`, result?.lastID);
      console.log(`[createCode] Changes:`, result?.changes);
      
      // Small delay to ensure write is committed
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Verify the code was actually inserted
      const verify = await db.get("SELECT * FROM codes WHERE code = ?", [code]);
      if (!verify) {
        console.log(`[createCode] WARNING: Code verification failed - code not found in database`);
        throw new Error("Code was not inserted into database - verification failed");
      }
      console.log(`[createCode] Code verified in database:`, verify);
      
      return code;
    } catch (insertError: any) {
      console.log(`[createCode] Database insert error:`, insertError);
      console.log(`[createCode] Error message:`, insertError?.message);
      console.log(`[createCode] Error code:`, insertError?.code);
      throw insertError;
    }
  } catch (e) {
    console.log("Error creating code:", e);
    throw e;
  }
};

/**
 * Validate if a code exists and is unused
 */
export const validateCode = async (code: string): Promise<{ valid: boolean; coins?: number; message?: string }> => {
  try {
    const codeRecord = await db.get("SELECT * FROM codes WHERE code = ?", [code.toUpperCase().trim()]);
    
    if (!codeRecord) {
      return { valid: false, message: "Código no válido." };
    }
    
    if (codeRecord.used === 1) {
      return { valid: false, message: "Este código ya ha sido usado." };
    }
    
    // Check if code has expired
    if (codeRecord.expires_at) {
      const now = new Date().getTime();
      if (codeRecord.expires_at < now) {
        return { valid: false, message: "Este código ha expirado." };
      }
    }
    
    return { valid: true, coins: codeRecord.coins };
  } catch (e) {
    console.log("Error validating code:", e);
    return { valid: false, message: "Error al validar el código." };
  }
};

/**
 * Mark a code as used
 */
export const markCodeAsUsed = async (code: string, auth: string): Promise<void> => {
  try {
    const now = new Date().getTime();
    await db.run(
      "UPDATE codes SET used = 1, used_by_auth = ?, used_at = ? WHERE code = ?",
      [auth, now, code.toUpperCase().trim()]
    );
  } catch (e) {
    console.log("Error marking code as used:", e);
    throw e;
  }
};

/**
 * Record a coin redemption in the database
 */
export const recordCoinRedemption = async (auth: string, code: string, coins: number): Promise<void> => {
  try {
    const now = new Date().getTime();
    await db.run(
      "INSERT INTO coin_redemptions (player_auth, code, coins_received, redeemed_at) VALUES (?, ?, ?, ?)",
      [auth, code.toUpperCase().trim(), coins, now]
    );
  } catch (e) {
    console.log("Error recording coin redemption:", e);
    // Don't throw - this is just for tracking
  }
};

/**
 * Redeem a code for coins
 */
export const redeemCode = async (auth: string, code: string): Promise<{ success: boolean; coins?: number; message: string }> => {
  try {
    // Validate code
    const validation = await validateCode(code);
    if (!validation.valid) {
      return { success: false, message: validation.message || "Código no válido." };
    }
    
    // Mark code as used
    await markCodeAsUsed(code, auth);
    
    // Add coins to player
    const coinsToAdd = validation.coins || 0;
    await addCoins(auth, coinsToAdd);
    
    // Record redemption for tracking
    await recordCoinRedemption(auth, code, coinsToAdd);
    
    return {
      success: true,
      coins: coinsToAdd,
      message: `¡Código canjeado exitosamente! Has recibido ${coinsToAdd} monedas.`,
    };
  } catch (e) {
    console.log("Error redeeming code:", e);
    return { success: false, message: "Error al canjear el código. Inténtalo de nuevo." };
  }
};

/**
 * Update a player's name in the database to include or remove the VIP star
 * Note: Haxball doesn't support changing player names dynamically, so this updates
 * the database. The name will update when the player rejoins.
 * @param playerId - The player's ID in the room (optional, for avatar update)
 * @param auth - The player's auth string
 */
export const updatePlayerNameWithVIP = async (playerId: number | null, auth: string): Promise<void> => {
  try {
    const isPlayerVIP = await isVIP(auth);
    
    // Get current name from database
    const playerData = await db.get("SELECT name FROM players WHERE auth = ?", [auth]);
    if (!playerData) {
      return; // Player not found in database
    }
    
    let currentName = playerData.name || "";
    
    // Get the base name (remove star if it exists)
    let baseName = currentName;
    if (baseName.endsWith("⭐")) {
      baseName = baseName.slice(0, -1).trim();
    }
    
    // Update name in database with or without star
    if (isPlayerVIP) {
      if (!currentName.endsWith("⭐")) {
        const newName = `${baseName}⭐`;
        await db.run("UPDATE players SET name = ? WHERE auth = ?", [newName, auth]);
        
        // Also update the PlayerAugmented object if player is online
        if (playerId !== null) {
          const playerAug = players.find(p => p.id === playerId);
          if (playerAug) {
            playerAug.name = newName;
          }
          // Set avatar as visual indicator (since name can't be changed dynamically)
          room.setPlayerAvatar(playerId, "⭐");
        }
      }
    } else {
      if (currentName.endsWith("⭐")) {
        await db.run("UPDATE players SET name = ? WHERE auth = ?", [baseName, auth]);
        
        // Also update the PlayerAugmented object if player is online
        if (playerId !== null) {
          const playerAug = players.find(p => p.id === playerId);
          if (playerAug) {
            playerAug.name = baseName;
          }
          // Clear avatar star
          room.setPlayerAvatar(playerId, "");
        }
      }
    }
  } catch (e) {
    console.log("Error updating player name with VIP:", e);
  }
};

/**
 * Update all online players' names based on their VIP status
 * Should be called periodically to handle VIP expiration
 * Uses avatar as immediate visual indicator since names can't be changed dynamically
 */
export const updateAllPlayerNamesWithVIP = async (): Promise<void> => {
  try {
    const playerList = room.getPlayerList();
    for (const p of playerList) {
      if (p.auth) {
        const isPlayerVIP = await isVIP(p.auth);
        
        // Update database name (will apply on rejoin)
        await updatePlayerNameWithVIP(p.id, p.auth);
        
        // Set avatar as immediate visual indicator
        // Note: We use avatar as a visual indicator since Haxball doesn't support
        // changing player names dynamically. The name in the database will be updated
        // and will show with the star when the player rejoins.
        if (isPlayerVIP) {
          room.setPlayerAvatar(p.id, "⭐");
        } else {
          // Clear avatar star for non-VIP players
          // Note: This might clear other avatars, but VIP status takes priority
          room.setPlayerAvatar(p.id, "");
        }
      }
    }
  } catch (e) {
    console.log("Error updating all player names with VIP:", e);
  }
};

