import { room, PlayerAugmented, db } from "../index";
import { getRankFromElo, getPlayerRank as getPlayerRankFromDb } from "./rank";

// Get color for each rank
const getRankColor = (rank: string): number => {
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
const getPlayerRank = async (p: PlayerAugmented): Promise<string> => {
  const rank = await getPlayerRankFromDb(p.auth);
  
  if (rank === null) {
    // Not classified, show "Unranked"
    return "Unranked";
  }
  
  // Return the rank (either from DB or calculated from ELO)
  return rank;
};

export const sendMessage = (
  msg: string,
  p?: PlayerAugmented | PlayerObject | null,
) => {
  if (p) {
    room.sendAnnouncement(`[AH] ${msg}`, p.id, 0xd6cedb, "small", 2);
  } else {
    room.sendAnnouncement(`[Server] ${msg}`, undefined, 0xd6cedb, "small", 0);
  }
};

export const playerMessage = async (p: PlayerAugmented, msg: string) => {
  if (p.afk) {
    sendMessage(`Estas AFK. Escribe "!back" para volver.`, p);
    return;
  }
  
  const card = p.cardsAnnounced < 1 ? `` : p.cardsAnnounced < 2 ? `🟨 ` : `🟥 `;
  
  // Check if player is admin - use strong red color for admins
  const isAdmin = room.getPlayer(p.id)?.admin || false;
  let messageColor: number;
  let rankPrefix: string;
  
  if (isAdmin) {
    messageColor = 0xFF0000; // Strong red for admins
    rankPrefix = "Admin";
  } else {
    const rank = await getPlayerRank(p);
    messageColor = getRankColor(rank);
    rankPrefix = rank;
  }
  
  room.sendAnnouncement(
    `[${rankPrefix}] ${card}${p.name}: ${msg}`,
    undefined,
    messageColor,
    "normal",
    1,
  );
};
