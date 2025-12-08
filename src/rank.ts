/**
 * Rank System
 * Handles rank calculation, promotion, demotion, and classification
 */

import { db } from "..";

// Get rank from ELO (Spanish ranks)
export const getRankFromElo = (elo: number): string => {
  if (elo < 1130) return "Bronce";
  if (elo < 1310) return "Plata";
  if (elo < 1440) return "Oro";
  if (elo < 1550) return "Diamante";
  if (elo < 1660) return "Maestro";
  return "Leyenda";
};

// Get rank configuration from database
export const getRankConfig = async (rank: string) => {
  try {
    const config = await db.get(
      "SELECT * FROM rank_config WHERE rank = ?",
      [rank]
    );
    return config;
  } catch (e) {
    console.log("Error getting rank config:", e);
    return null;
  }
};

// Calculate and return rank based on ELO
export const calculateRank = async (elo: number): Promise<string> => {
  return getRankFromElo(elo);
};

// Update player's rank in database based on current ELO
export const updatePlayerRank = async (auth: string, elo: number): Promise<void> => {
  try {
    const newRank = getRankFromElo(elo);
    await db.run(
      "UPDATE players SET rank = ? WHERE auth = ?",
      [newRank, auth]
    );
  } catch (e) {
    console.log("Error updating player rank:", e);
  }
};

// Get player's current rank from database
export const getPlayerRank = async (auth: string): Promise<string | null> => {
  try {
    const playerData = await db.get(
      "SELECT rank, is_classified, elo FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return null;
    }
    
    // If not classified, return null (will show as "Unranked")
    if (playerData.is_classified === 0) {
      return null;
    }
    
    // If has rank in DB, return it
    if (playerData.rank) {
      return playerData.rank;
    }
    
    // Fallback: calculate from ELO
    return getRankFromElo(playerData.elo || 1000);
  } catch (e) {
    console.log("Error getting player rank:", e);
    return null;
  }
};

// Check if player is classified (has completed 20 ranked matches)
export const isClassified = async (auth: string): Promise<boolean> => {
  try {
    const playerData = await db.get(
      "SELECT is_classified FROM players WHERE auth = ?",
      [auth]
    );
    return playerData?.is_classified === 1;
  } catch (e) {
    console.log("Error checking classification:", e);
    return false;
  }
};

// Get number of ranked matches played
export const getRankedMatchesPlayed = async (auth: string): Promise<number> => {
  try {
    const playerData = await db.get(
      "SELECT ranked_matches_played FROM players WHERE auth = ?",
      [auth]
    );
    return playerData?.ranked_matches_played || 0;
  } catch (e) {
    console.log("Error getting ranked matches played:", e);
    return 0;
  }
};

// Increment ranked matches counter
export const incrementRankedMatches = async (auth: string): Promise<void> => {
  try {
    await db.run(
      "UPDATE players SET ranked_matches_played = ranked_matches_played + 1 WHERE auth = ?",
      [auth]
    );
  } catch (e) {
    console.log("Error incrementing ranked matches:", e);
  }
};

// Complete classification (after 20 matches)
export const completeClassification = async (auth: string): Promise<void> => {
  try {
    // Get current ELO
    const playerData = await db.get(
      "SELECT elo FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return;
    }
    
    // Calculate rank from ELO
    const rank = getRankFromElo(playerData.elo || 1000);
    
    // Mark as classified and assign rank
    await db.run(
      "UPDATE players SET is_classified = 1, rank = ? WHERE auth = ?",
      [rank, auth]
    );
  } catch (e) {
    console.log("Error completing classification:", e);
  }
};

// Get next rank for a given rank
export const getNextRank = (currentRank: string): string | null => {
  const rankOrder = ["Bronce", "Plata", "Oro", "Diamante", "Maestro", "Leyenda"];
  const currentIndex = rankOrder.indexOf(currentRank);
  if (currentIndex === -1 || currentIndex === rankOrder.length - 1) {
    return null; // No next rank
  }
  return rankOrder[currentIndex + 1];
};

// Get previous rank for a given rank
export const getPreviousRank = (currentRank: string): string | null => {
  const rankOrder = ["Bronce", "Plata", "Oro", "Diamante", "Maestro", "Leyenda"];
  const currentIndex = rankOrder.indexOf(currentRank);
  if (currentIndex <= 0) {
    return null; // No previous rank
  }
  return rankOrder[currentIndex - 1];
};

// Check if player is eligible to enter promotion
export const checkPromotionEligibility = async (auth: string): Promise<boolean> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank, is_classified, in_promotion, in_demotion FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return false;
    }
    
    // Must be classified
    if (playerData.is_classified !== 1) {
      return false;
    }
    
    // Cannot be in promotion or demotion already
    if (playerData.in_promotion === 1 || playerData.in_demotion === 1) {
      return false;
    }
    
    // Get current rank
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    
    // Bronce has no promotion (entry rank)
    if (currentRank === "Bronce") {
      return false;
    }
    
    // Get next rank
    const nextRank = getNextRank(currentRank);
    if (!nextRank) {
      return false; // Already at highest rank
    }
    
    // Get next rank config
    const nextRankConfig = await getRankConfig(nextRank);
    if (!nextRankConfig) {
      return false;
    }
    
    // Check if ELO reached minimum for next rank
    const minEloForNextRank = nextRankConfig.min_elo;
    return (playerData.elo || 1000) >= minEloForNextRank;
  } catch (e) {
    console.log("Error checking promotion eligibility:", e);
    return false;
  }
};

// Enter promotion state
export const enterPromotion = async (auth: string): Promise<void> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return;
    }
    
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    const nextRank = getNextRank(currentRank);
    
    if (!nextRank) {
      return;
    }
    
    // Get promotion requirements for next rank
    const nextRankConfig = await getRankConfig(nextRank);
    if (!nextRankConfig) {
      return;
    }
    
    // Reset promotion counters and enter promotion
    await db.run(
      `UPDATE players 
       SET in_promotion = 1, 
           in_demotion = 0,
           promotion_wins = 0, 
           promotion_matches = 0 
       WHERE auth = ?`,
      [auth]
    );
  } catch (e) {
    console.log("Error entering promotion:", e);
  }
};

// Handle promotion result (called after each match)
export const handlePromotionResult = async (auth: string, won: boolean): Promise<{ completed: boolean; promoted: boolean }> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank, promotion_wins, promotion_matches, in_promotion FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData || playerData.in_promotion !== 1) {
      return { completed: false, promoted: false };
    }
    
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    const nextRank = getNextRank(currentRank);
    
    if (!nextRank) {
      return { completed: false, promoted: false };
    }
    
    // Get promotion requirements
    const nextRankConfig = await getRankConfig(nextRank);
    if (!nextRankConfig) {
      return { completed: false, promoted: false };
    }
    
    const promotionMatches = (playerData.promotion_matches || 0) + 1;
    const promotionWins = (playerData.promotion_wins || 0) + (won ? 1 : 0);
    const winsRequired = nextRankConfig.promotion_wins_required || 3;
    const matchesRequired = nextRankConfig.promotion_matches || 6;
    
    // Update counters
    await db.run(
      `UPDATE players 
       SET promotion_wins = ?, 
           promotion_matches = ? 
       WHERE auth = ?`,
      [promotionWins, promotionMatches, auth]
    );
    
    // Check if promotion completed
    if (promotionMatches >= matchesRequired) {
      const promoted = promotionWins >= winsRequired;
      
      if (promoted) {
        // Promote to next rank
        await db.run(
          `UPDATE players 
           SET rank = ?, 
               in_promotion = 0,
               promotion_wins = 0,
               promotion_matches = 0 
           WHERE auth = ?`,
          [nextRank, auth]
        );
        return { completed: true, promoted: true };
      } else {
        // Failed promotion - reduce ELO and stay in current rank
        const eloReduction = 30; // Fixed reduction for failed promotion
        await db.run(
          `UPDATE players 
           SET elo = elo - ?, 
               in_promotion = 0,
               promotion_wins = 0,
               promotion_matches = 0 
           WHERE auth = ?`,
          [eloReduction, auth]
        );
        return { completed: true, promoted: false };
      }
    }
    
    return { completed: false, promoted: false };
  } catch (e) {
    console.log("Error handling promotion result:", e);
    return { completed: false, promoted: false };
  }
};

// Check if player is eligible to enter demotion
export const checkDemotionEligibility = async (auth: string): Promise<boolean> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank, is_classified, in_promotion, in_demotion FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return false;
    }
    
    // Must be classified
    if (playerData.is_classified !== 1) {
      return false;
    }
    
    // Cannot be in promotion or demotion already
    if (playerData.in_promotion === 1 || playerData.in_demotion === 1) {
      return false;
    }
    
    // Get current rank
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    
    // Bronce cannot be demoted (lowest rank)
    if (currentRank === "Bronce") {
      return false;
    }
    
    // Get current rank config
    const currentRankConfig = await getRankConfig(currentRank);
    if (!currentRankConfig) {
      return false;
    }
    
    // Check if ELO dropped below minimum for current rank
    const minEloForCurrentRank = currentRankConfig.min_elo;
    return (playerData.elo || 1000) < minEloForCurrentRank;
  } catch (e) {
    console.log("Error checking demotion eligibility:", e);
    return false;
  }
};

// Enter demotion state
export const enterDemotion = async (auth: string): Promise<void> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData) {
      return;
    }
    
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    
    // Get demotion requirements for current rank
    const currentRankConfig = await getRankConfig(currentRank);
    if (!currentRankConfig) {
      return;
    }
    
    // Reset demotion counters and enter demotion
    await db.run(
      `UPDATE players 
       SET in_demotion = 1, 
           in_promotion = 0,
           demotion_wins = 0, 
           demotion_matches = 0 
       WHERE auth = ?`,
      [auth]
    );
  } catch (e) {
    console.log("Error entering demotion:", e);
  }
};

// Handle demotion result (called after each match)
export const handleDemotionResult = async (auth: string, won: boolean): Promise<{ completed: boolean; demoted: boolean }> => {
  try {
    // Get player data
    const playerData = await db.get(
      "SELECT elo, rank, demotion_wins, demotion_matches, in_demotion FROM players WHERE auth = ?",
      [auth]
    );
    
    if (!playerData || playerData.in_demotion !== 1) {
      return { completed: false, demoted: false };
    }
    
    const currentRank = playerData.rank || getRankFromElo(playerData.elo || 1000);
    const previousRank = getPreviousRank(currentRank);
    
    if (!previousRank) {
      return { completed: false, demoted: false };
    }
    
    // Get demotion requirements
    const currentRankConfig = await getRankConfig(currentRank);
    if (!currentRankConfig) {
      return { completed: false, demoted: false };
    }
    
    const demotionMatches = (playerData.demotion_matches || 0) + 1;
    const demotionWins = (playerData.demotion_wins || 0) + (won ? 1 : 0);
    const winsRequired = currentRankConfig.demotion_wins_required || 3;
    const matchesRequired = currentRankConfig.demotion_matches || 6;
    
    // Update counters
    await db.run(
      `UPDATE players 
       SET demotion_wins = ?, 
           demotion_matches = ? 
       WHERE auth = ?`,
      [demotionWins, demotionMatches, auth]
    );
    
    // Check if demotion completed
    if (demotionMatches >= matchesRequired) {
      const avoided = demotionWins >= winsRequired;
      
      if (avoided) {
        // Avoided demotion - stay in current rank
        await db.run(
          `UPDATE players 
           SET in_demotion = 0,
               demotion_wins = 0,
               demotion_matches = 0 
           WHERE auth = ?`,
          [auth]
        );
        return { completed: true, demoted: false };
      } else {
        // Demoted to previous rank
        await db.run(
          `UPDATE players 
           SET rank = ?, 
               in_demotion = 0,
               demotion_wins = 0,
               demotion_matches = 0 
           WHERE auth = ?`,
          [previousRank, auth]
        );
        return { completed: true, demoted: true };
      }
    }
    
    return { completed: false, demoted: false };
  } catch (e) {
    console.log("Error handling demotion result:", e);
    return { completed: false, demoted: false };
  }
};

