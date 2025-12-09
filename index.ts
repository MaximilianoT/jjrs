import { Headless } from "haxball.js";
import { addToGame, handlePlayerLeaveOrAFK, isRanked } from "./src/chooser";
import { isCommand, handleCommand } from "./src/command";
import { playerMessage, sendMessage } from "./src/message";
import {
  handleBallOutOfBounds,
  handleBallInPlay,
  clearThrowInBlocks,
} from "./src/out";
import { checkAllX, rotateBall } from "./src/superpower";
import { handleLastTouch } from "./src/offside";
import { checkFoul as checkFoulFunction } from "./src/foul";
import * as fs from "fs";
import { applySlowdown } from "./src/slowdown";
import initChooser from "./src/chooser";
import { welcomePlayer } from "./src/welcome";
import { initDb, recordGoal, recordOwnGoal, recordAssist } from "./src/db";
import { chatCooldownSeconds } from "./src/settings";
import { setBallInvMassAndColor, teamplayBoost } from "./src/teamplayBoost";
import { applyRotation } from "./src/rotateBall";
import { afk } from "./src/afk";
import { initPlayer } from "./src/welcome";
import { updateAllPlayerNamesWithVIP } from "./src/vip";
import * as crypto from "node:crypto";

export const version = '1.3.6 (16/09/2025)'

export interface lastTouch {
  byPlayer: PlayerAugmented;
  x: number;
  y: number;
}

export interface previousTouch {
  byPlayer: PlayerAugmented;
  x: number;
  y: number;
}
export interface holdPlayer {
  // used to save player data in memory for each game to handle him
  // returning to game and stats
  id: number;
  auth: string;
  team: TeamID;
}

export class PlayerAugmented {
  id: number;
  name: string;
  auth: string; // so that it doesn't disappear
  foulsMeter: number; // can be a decimal. over 1.0 => yellow card, over 2.0 => red card
  cardsAnnounced: number; // same as foulsMeter
  sliding: boolean;
  conn: string;
  activation: number;
  team: 0 | 1 | 2;
  slowdown: number;
  slowdownUntil: number;
  cooldownUntil: number;
  fouledAt: { x: number; y: number };
  canCallFoulUntil: number;
  afk: boolean;
  afkCounter: number;
  elo: number;
  isClassified: boolean; // Whether player has completed 20 ranked matches
  chatCooldownUntil: number; // Chat cooldown timestamp
  mutedUntil: number; // Mute expiration timestamp (0 if not muted)
  constructor(p: PlayerObject & Partial<PlayerAugmented>) {
    this.id = p.id;
    this.name = p.name;
    this.auth = p.auth;
    this.conn = p.conn;
    this.team = p.team;
    this.foulsMeter = p.foulsMeter || 0;
    this.cardsAnnounced = p.cardsAnnounced || 0;
    this.activation = 0;
    this.sliding = false;
    this.slowdown = p.slowdown || 0;
    this.slowdownUntil = p.slowdownUntil || 0;
    this.cooldownUntil = p.cooldownUntil || 0;
    this.canCallFoulUntil = 0;
    this.fouledAt = { x: 0, y: 0 };
    this.afk = false;
    this.afkCounter = 0;
    this.elo = 1200;
    this.isClassified = p.isClassified || false;
    this.chatCooldownUntil = p.chatCooldownUntil || 0;
    this.mutedUntil = p.mutedUntil || 0;
  }
  get position() {
    return room.getPlayer(this.id).position;
  }
}

let gameId = 0;
export class Game {
  id: number;
  inPlay: boolean;
  animation: boolean;
  eventCounter: number;
  lastTouch: lastTouch | null;
  previousTouch: previousTouch | null;
  lastKick: PlayerObject | null;
  ballRotation: { x: number; y: number; power: number };
  positionsDuringPass: PlayerObject[];
  skipOffsideCheck: boolean;
  holdPlayers: holdPlayer[];
  rotateNextKick: boolean;
  boostCount: number;
  startTime: number; // Game start timestamp in milliseconds
  timeLimit: number; // Game time limit in minutes
  playerStats: Map<string, { goals: number; assists: number; ownGoals: number }>; // Track per-match stats
  redScore: number; // Track red team score during game
  blueScore: number; // Track blue team score during game

  constructor() {
    gameId += 1;
    this.id = gameId;
    this.eventCounter = 0; // to debounce some events
    this.inPlay = true;
    this.lastTouch = null;
    this.previousTouch = null;
    this.lastKick = null;
    this.animation = false;
    this.ballRotation = { x: 0, y: 0, power: 0 };
    this.positionsDuringPass = [];
    this.skipOffsideCheck = false;
    this.holdPlayers = JSON.parse(JSON.stringify(players.map(p => { return { id: p.id, auth: p.auth, team: p.team }})))
    this.rotateNextKick = false;
    this.boostCount = 0;
    this.startTime = new Date().getTime();
    this.timeLimit = 5; // Default 5 minutes, will be updated from room settings
    this.playerStats = new Map(); // Initialize per-match stats tracking
    this.redScore = 0; // Initialize scores
    this.blueScore = 0;
  }
  rotateBall() {
    rotateBall(this);
  }
  handleBallTouch() {
    const ball = room.getDiscProperties(0);
    if (!ball) {
      return;
    }
    for (const p of room.getPlayerList()) {
      const prop = room.getPlayerDiscProperties(p.id);
      if (!prop) {
        continue;
      }
      const dist = Math.sqrt((prop.x - ball.x) ** 2 + (prop.y - ball.y) ** 2);
      const isTouching = dist < prop.radius + ball.radius + 0.1;
      if (isTouching) {
        const pAug = toAug(p);
        pAug.sliding = false;
        handleLastTouch(this, pAug);
      }

      // Used for cancelling teamplay. I dont want to enemy
      // team to be able to hit boosted ball when intercepting
      // strength
      if ((this.lastKick?.team == p.team) || !this.inPlay) { continue }
      const distPredicted = Math.sqrt(((prop.x+prop.xspeed*2) - (ball.x+ball.xspeed*2)) ** 2 + ((prop.y+prop.yspeed*2) - (ball.y+ball.yspeed*2)) ** 2);
      const isAlmostTouching = distPredicted < prop.radius + ball.radius + 5;
      if (isAlmostTouching) {
        this.boostCount = 0;
        this.lastKick = null;
        setBallInvMassAndColor(this);
      }
    }
  }
  handleBallOutOfBounds() {
    handleBallOutOfBounds(this);
  }
  handleBallInPlay() {
    handleBallInPlay(this);
  }
  checkAllX() {
    checkAllX(this);
  }
  checkFoul() {
    checkFoulFunction();
  }
  applySlowdown() {
    applySlowdown();
  }
}

export let players: PlayerAugmented[] = [];
export let toAug = (p: PlayerObject) => {
  const found = players.find((pp) => pp.id == p.id);
  if (!found) {
    throw(`Lookup for player with id ${p.id} failed. Player is not in the players array: ${JSON.stringify(players)}`);
  }
  return found;
};
export let room: RoomObject;
export let game: Game | null;
export let db: any;
export let adminPass: string = crypto.randomBytes(6).toString("hex");

const roomBuilder = async (HBInit: Headless, args: RoomConfigObject) => {
  room = HBInit(args);
  db = await initDb();
  const rsStadium = fs.readFileSync("./maps/rs5.hbs", {
    encoding: "utf8",
    flag: "r",
  });
  room.setCustomStadium(rsStadium);
  room.setTimeLimit(5);
  room.setScoreLimit(3);
  room.setTeamsLock(true);
  if (process.env.DEBUG) {
    room.setScoreLimit(1);
    room.setTimeLimit(1);
  }
  room.startGame();
 
  let i = 0;
  let vipNameCheckCounter = 0;
  
  room.onTeamGoal = async (team) => {
    // Get current scores (after goal is scored)
    const scores = room.getScores();
    const redScore = scores?.red || 0;
    const blueScore = scores?.blue || 0;
    
    // Update game score tracking
    if (game) {
      game.redScore = redScore;
      game.blueScore = blueScore;
    }
    
    // Calculate time remaining (in seconds)
    let timeRemaining = 0;
    if (game) {
      const elapsed = Math.floor((new Date().getTime() - game.startTime) / 1000);
      const totalSeconds = game.timeLimit * 60;
      timeRemaining = Math.max(0, totalSeconds - elapsed);
    }
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = Math.floor(timeRemaining % 60);
    const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    if (game?.lastTouch?.byPlayer.team === team) {
      // Regular goal
      const scorer = game.lastTouch.byPlayer;
      
      // Record goal in database (lifetime stats)
      await recordGoal(scorer.auth);
      
      // Track goal in match stats
      if (!game.playerStats.has(scorer.auth)) {
        game.playerStats.set(scorer.auth, { goals: 0, assists: 0, ownGoals: 0 });
      }
      const scorerStats = game.playerStats.get(scorer.auth)!;
      scorerStats.goals += 1;
      
      // Check for assist
      let assistText = "";
      if (game?.previousTouch?.byPlayer.id !== scorer.id && game?.previousTouch?.byPlayer.team === scorer.team) {
        const assister = game.previousTouch.byPlayer;
        assistText = ` (Assist: ${assister.name})`;
        
        // Record assist in database (lifetime stats)
        await recordAssist(assister.auth);
        
        // Track assist in match stats
        if (!game.playerStats.has(assister.auth)) {
          game.playerStats.set(assister.auth, { goals: 0, assists: 0, ownGoals: 0 });
        }
        const assisterStats = game.playerStats.get(assister.auth)!;
        assisterStats.assists += 1;
      }
      
      // Format: [Server] GOAL! 🟥 0 - 2 🟦 🕒1:25 ⚽ Monkey (Assist: Sr.Choripan)
      sendMessage(`⚽ GOL DE ${scorer.name}!!! 🟥 ${redScore} - ${blueScore} 🟦 🕒${timeStr} Asistencia: ${assistText}`);
    } else {
      // Own goal
      const ownGoaler = game?.lastTouch?.byPlayer;
      if (ownGoaler && game) {
        // Format: [Server] OWN GOAL! 🟥 0 - 2 🟦 🕒1:25 ⚽ Monkey
        sendMessage(`⚽ GOL EN CONTRA DE ${ownGoaler.name}!!! 🟥 ${redScore} - ${blueScore} 🟦 🕒${timeStr} `);
        
        // Record own goal in database (lifetime stats)
        await recordOwnGoal(ownGoaler.auth);
        
        // Track own goal in match stats
        if (!game.playerStats.has(ownGoaler.auth)) {
          game.playerStats.set(ownGoaler.auth, { goals: 0, assists: 0, ownGoals: 0 });
        }
        const ownGoalerStats = game.playerStats.get(ownGoaler.auth)!;
        ownGoalerStats.ownGoals += 1;
      }
    }
  };

  room.onGameTick = () => {
    if (!game) {
      return;
    }
    try {
      i++;
      game.handleBallTouch();
      if (i > 6) {
        if (game.inPlay) {
          game.handleBallOutOfBounds();
          game.rotateBall();
        } else {
          game.handleBallInPlay();
        }
        game.applySlowdown();
        afk.onTick();
        game.checkAllX();
        game.checkFoul();
        i = 0;
      }
      // Check VIP names every 300 ticks (~5 seconds) to handle expiration
      vipNameCheckCounter++;
      if (vipNameCheckCounter >= 300) {
        updateAllPlayerNamesWithVIP().catch(e => console.log("Error updating VIP names:", e));
        vipNameCheckCounter = 0;
      }
    } catch (e) {
      console.log("Error:", e);
    }
  };

  room.onPlayerActivity = (p) => {
    afk.onActivity(p);
  };

  room.onPlayerJoin = async (p) => {
    if (!p.auth) {
      room.kickPlayer(p.id, "Your auth key is invalid. Change at haxball.com/playerauth", false);
      return
    }
    if (process.env.DEBUG) {
      room.setPlayerAdmin(p.id, true);
    } else {
      if (players.map((p) => p.auth).includes(p.auth)) {
        room.kickPlayer(p.id, "You are already on the server.", false);
        return
      }
    }
    welcomePlayer(room, p);
    room.setPlayerAvatar(p.id, "");
    await initPlayer(p);
    addToGame(room, p);
  };

  room.onPlayerLeave = async (p) => {
    // Apply quit penalty immediately if player quits during ranked match
    if (game && isRanked && p.auth) {
      // Check if player was in the game (in holdPlayers)
      const wasInGame = game.holdPlayers.some(hp => hp.auth === p.auth);
      if (wasInGame) {
        try {
          const quitPenalty = 20; // Fixed penalty amount
          
          // Get player name before they leave
          const playerName = p.name || "Unknown";
          
          // Apply penalty to ELO
          await db.run("UPDATE players SET elo = elo - ? WHERE auth = ?", [quitPenalty, p.auth]);
          
          // Update player rank after penalty
          const playerData = await db.get("SELECT elo FROM players WHERE auth = ?", [p.auth]);
          if (playerData) {
            const { updatePlayerRank } = await import("./src/rank");
            await updatePlayerRank(p.auth, playerData.elo || 1000);
          }
          
          // Send message to everyone
          sendMessage(`${playerName} abandonó el partido. -${quitPenalty} ELO`);
        } catch (e) {
          console.log(`Error applying quit penalty for ${p.auth}:`, e);
        }
      }
    }
    
    players = players.filter((pp) => p.id != pp.id);
    await handlePlayerLeaveOrAFK();
  };

  room.onPlayerChat = (p, msg) => {
    const pp = toAug(p);
    const isAdmin = room.getPlayer(p.id)?.admin || false;
    
    if (process.env.DEBUG) {
      if (msg == "a") {
        room.setPlayerDiscProperties(p.id, { x: -10 });
      }
    }
    if (msg == "!debug") {
      console.log(game);
      return false;
    }

    if (isCommand(msg)) {
      // Only log VIP/coins related commands
      const commandName = msg.trim().slice(1).split(" ")[0].toLowerCase();
      const vipCoinsCommands = ['code', 'gencode', 'givevip', 'buy', 'coins', 'vip'];
      if (vipCoinsCommands.includes(commandName)) {
        console.log(`[index] Command detected: ${msg} from ${pp.name}`);
      }
      handleCommand(pp, msg);
      return false;
    }

    // Check if player is classified (allow admins to chat regardless)
    if (!isAdmin && !pp.isClassified) {
      sendMessage(
        "❌ Debes completar los 20 partidos clasificatorios para chatear.",
        pp
      );
      return false;
    }

    // Check if player is muted
    if (pp.mutedUntil && pp.mutedUntil > new Date().getTime()) {
      const minutesLeft = Math.ceil((pp.mutedUntil - new Date().getTime()) / (60 * 1000));
      sendMessage(
        `❌ Estás silenciado. Tiempo restante: ${minutesLeft} minuto${minutesLeft !== 1 ? 's' : ''}.`,
        pp
      );
      return false;
    } else if (pp.mutedUntil && pp.mutedUntil <= new Date().getTime()) {
      // Mute expired, clear it
      pp.mutedUntil = 0;
    }

    // Check chat cooldown (admins bypass cooldown)
    if (!isAdmin) {
      const now = new Date().getTime();
      if (pp.chatCooldownUntil > now) {
        const remainingSeconds = Math.ceil((pp.chatCooldownUntil - now) / 1000);
        sendMessage(
          `⏱️ Chat cooldown: ${remainingSeconds} segundo${remainingSeconds !== 1 ? 's' : ''}`,
          pp
        );
        return false;
      }
      
      // Set cooldown after message (5 seconds)
      pp.chatCooldownUntil = now + (chatCooldownSeconds * 1000);
    }

    playerMessage(pp, msg);
    return false;
  };

  room.onGameStart = (_) => {
    players.forEach((p) => {
      p.slowdownUntil = 0;
      p.foulsMeter = 0;
      p.cardsAnnounced = 0;
      p.activation = 0;
      p.sliding = false;
      p.slowdown = 0;
      p.slowdownUntil = 0;
      p.cooldownUntil = 0;
      p.canCallFoulUntil = 0;
    });
    game = new Game();
    // Set time limit (5 minutes normally, 1 minute in DEBUG)
    if (game) {
      game.timeLimit = process.env.DEBUG ? 1 : 5;
      game.startTime = new Date().getTime();
    }
    clearThrowInBlocks();
    room.getPlayerList().forEach((p) => room.setPlayerAvatar(p.id, ""));
  };

  room.onPositionsReset = () => {
    clearThrowInBlocks();
    if (game) {
      game.animation = false;
      room.setDiscProperties(0, {
        xspeed: 0,
        yspeed: 0,
        xgravity: 0,
        ygravity: 0,
      }); // without this, there was one tick where the ball's gravity was applied, and the ball has moved after positions reset.
      game.ballRotation = { x: 0, y: 0, power: 0 };
    }
  };

  room.onGameStop = (_) => {
    if (game) {
      game = null;
    }
  };

  room.onPlayerTeamChange = (p) => {
    if (process.env.DEBUG) {
      //room.setPlayerDiscProperties(p.id, {x: -10, y: 0})
    }
    toAug(p).team = p.team;
  };

  room.onPlayerBallKick = (p) => {
    if (game) {
      const pp = toAug(p);
      teamplayBoost(game, p);
      applyRotation(game, p);
      handleLastTouch(game, pp);
      if (pp.activation > 20) {
        pp.activation = 0;
        room.setPlayerAvatar(p.id, "");
      }
    }
  };

  room.onRoomLink = (url) => {
    console.log(`Room link: ${url}`);
    console.log(`Admin Password: ${adminPass}`);
  };

  initChooser(room); // must be called at the end
};

export default roomBuilder;
