import { AsyncDatabase as Database } from "promised-sqlite3";
import { game, PlayerAugmented } from "..";
import { runMigrations } from "./db-migrations";
import { decodeHexIP } from "./utils";

export let db: any;

const createTables = async (db: any) => {
  const createStatements = [
    `CREATE TABLE "players" (
            "id"	INTEGER,
            "auth"	TEXT NOT NULL,
            "name"	TEXT,
            "elo"	INTEGER,
            PRIMARY KEY("id" AUTOINCREMENT)
    );`,
    `CREATE UNIQUE INDEX auth ON players(auth)`,
  ];

  for (const t of createStatements) {
    await db.run(t);
  }
};

export const initDb = async () => {
  db = await Database.open("db.sqlite");
  // Uncomment for DB SQL Debug:
  //db.inner.on("trace", (sql: any) => console.log("[TRACE]", sql));
  try {
    console.log("Creating DB...");
    await createTables(db);
  } catch (e) {
    console.log("\nDB tables already created.");
  }
  
  // Run migrations to add new tables and columns
  await runMigrations(db);
  
  return db;
};

interface ReadPlayer {
  elo: number;
}

export const getOrCreatePlayer = async (
  p: { auth: string, name: string, conn?: string },
): Promise<ReadPlayer> => {
  const auth = p.auth;
  const playerInDb = await db.get("SELECT elo FROM players WHERE auth=?", [
    auth,
  ]);
  if (!playerInDb) {
    // New players start at 1000 ELO, unranked (is_classified = 0)
    // Decode hex-encoded IP address from p.conn
    const decodedIP = p.conn ? decodeHexIP(p.conn) : null;
    await db.run(
      "INSERT INTO players(auth, name, elo, is_classified, ranked_matches_played, coins, goals, own_goals, assists, last_ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [p.auth, p.name, 1000, 0, 0, 0, 0, 0, 0, decodedIP]
    );
    const newPlayer = { elo: 1000 };
    return newPlayer;
  }
  return playerInDb;
};

// Record goal statistics
export const recordGoal = async (auth: string) => {
  try {
    await db.run("UPDATE players SET goals = goals + 1 WHERE auth = ?", [auth]);
  } catch (e) {
    console.log("Error recording goal:", e);
  }
};

// Record own goal statistics
export const recordOwnGoal = async (auth: string) => {
  try {
    await db.run("UPDATE players SET own_goals = own_goals + 1 WHERE auth = ?", [auth]);
  } catch (e) {
    console.log("Error recording own goal:", e);
  }
};

// Record assist statistics
export const recordAssist = async (auth: string) => {
  try {
    await db.run("UPDATE players SET assists = assists + 1 WHERE auth = ?", [auth]);
  } catch (e) {
    console.log("Error recording assist:", e);
  }
};

// Record card statistics
export const recordCard = async (auth: string, cardType: "yellow" | "red", foulsMeter?: number, matchId?: number) => {
  try {
    const timestamp = new Date().getTime();
    
    // Update lifetime stats in players table
    if (cardType === "yellow") {
      await db.run("UPDATE players SET yellow_cards = yellow_cards + 1 WHERE auth = ?", [auth]);
    } else if (cardType === "red") {
      await db.run("UPDATE players SET red_cards = red_cards + 1 WHERE auth = ?", [auth]);
    }
    
    // Record individual card event in cards table
    await db.run(
      `INSERT INTO cards (player_auth, card_type, match_id, timestamp, fouls_meter) 
       VALUES (?, ?, ?, ?, ?)`,
      [auth, cardType, matchId || null, timestamp, foulsMeter || null]
    );
  } catch (e) {
    console.log("Error recording card:", e);
  }
};

// Record a match in match history
export interface MatchPlayerData {
  auth: string;
  team: number;
  eloBefore: number;
  eloAfter: number;
  eloChange: number;
  goals: number;
  assists: number;
  ownGoals: number;
  won: boolean;
}

export interface MatchData {
  isRanked: boolean;
  redScore: number;
  blueScore: number;
  winnerTeam: number;
  durationSeconds: number;
  players: MatchPlayerData[];
}

export const recordMatch = async (matchData: MatchData): Promise<number | null> => {
  try {
    const timestamp = new Date().getTime();
    
    // Insert match record
    const result = await db.run(
      `INSERT INTO matches (timestamp, is_ranked, red_score, blue_score, winner_team, duration_seconds) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        timestamp,
        matchData.isRanked ? 1 : 0,
        matchData.redScore,
        matchData.blueScore,
        matchData.winnerTeam,
        matchData.durationSeconds
      ]
    );
    
    const matchId = result.lastID;
    
    // Insert player match records
    for (const player of matchData.players) {
      await db.run(
        `INSERT INTO match_players 
         (match_id, player_auth, team, elo_before, elo_after, elo_change, goals, assists, own_goals, won) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          matchId,
          player.auth,
          player.team,
          player.eloBefore,
          player.eloAfter,
          player.eloChange,
          player.goals,
          player.assists,
          player.ownGoals,
          player.won ? 1 : 0
        ]
      );
    }
    
    return matchId;
  } catch (e) {
    console.log("Error recording match:", e);
    return null;
  }
};

// Get last N matches for a player
export const getPlayerMatchHistory = async (auth: string, limit: number = 5) => {
  try {
    const matches = await db.all(
      `SELECT 
        m.id,
        m.timestamp,
        m.is_ranked,
        m.red_score,
        m.blue_score,
        m.winner_team,
        m.duration_seconds,
        mp.team,
        mp.elo_before,
        mp.elo_after,
        mp.elo_change,
        mp.goals,
        mp.assists,
        mp.own_goals,
        mp.won
      FROM match_players mp
      INNER JOIN matches m ON mp.match_id = m.id
      WHERE mp.player_auth = ?
      ORDER BY m.timestamp DESC
      LIMIT ?`,
      [auth, limit]
    );
    return matches;
  } catch (e) {
    console.log("Error getting player match history:", e);
    return [];
  }
};

// Get player statistics
export interface PlayerStats {
  goals: number;
  ownGoals: number;
  assists: number;
  yellowCards: number;
  redCards: number;
  matchesWon: number;
  matchesLost: number;
}

export const getPlayerStats = async (auth: string): Promise<PlayerStats | null> => {
  try {
    // Get stats from players table
    const playerData = await db.get(
      `SELECT goals, own_goals, assists, yellow_cards, red_cards 
       FROM players 
       WHERE auth = ?`,
      [auth]
    );
    
    if (!playerData) {
      return null;
    }
    
    // Get matches won and lost from match_players table
    const matchStats = await db.get(
      `SELECT 
        SUM(CASE WHEN won = 1 THEN 1 ELSE 0 END) as matches_won,
        SUM(CASE WHEN won = 0 THEN 1 ELSE 0 END) as matches_lost
       FROM match_players
       WHERE player_auth = ?`,
      [auth]
    );
    
    return {
      goals: playerData.goals || 0,
      ownGoals: playerData.own_goals || 0,
      assists: playerData.assists || 0,
      yellowCards: playerData.yellow_cards || 0,
      redCards: playerData.red_cards || 0,
      matchesWon: matchStats?.matches_won || 0,
      matchesLost: matchStats?.matches_lost || 0,
    };
  } catch (e) {
    console.log("Error getting player stats:", e);
    return null;
  }
};
