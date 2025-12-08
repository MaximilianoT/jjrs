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
