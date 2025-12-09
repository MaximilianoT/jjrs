import { db } from "./db";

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
export const grantVIP = async (auth: string, days: number): Promise<void> => {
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

