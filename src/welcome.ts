import { sendMessage } from "./message";
import { getOrCreatePlayer } from "./db";
import { db, game, players, PlayerAugmented } from "..";
import config from "../config";
import { decodeHexIP } from "./utils";

export const welcomePlayer = (room: RoomObject, p: PlayerObject) => {
  sendMessage("Bienvenido a Anarchy Haxball! Visita anarchyhaxball.com.ar para mas informacion.", p);
  sendMessage(`${config.roomName}\nUsa "!help" para ver todos los comandos.}.`, p);
  sendMessage(
    `Apreta "X" para deslizarte. Apreta "X" por mas tiempo para correr. Los pases entre el equipo hacen los tiros mas fuertes.`,
    p,
  );
};

export const initPlayer = async (p: PlayerObject) => {
  let newPlayer = new PlayerAugmented(p);
  if (game) {
    const found = game.holdPlayers.find((pp) => pp.auth == p.auth);
    // If player reconnected into the same game, apply cooldowns, cards and
    // injuries.
    if (found) {
      // player was already in game
      // disallow reconnect on the same game (giving red card)
      newPlayer = new PlayerAugmented({
        ...p,
        foulsMeter: 2,
        cardsAnnounced: 2
      });
      found.id = p.id  // so that the elo decrease is shown to him
    } else {
      // when he connects during the game, push in with team: 0 to not
      // assign any points, but not let him back in on reconnect (in
      // case he abuses red card + reconnect during warmup)
      game.holdPlayers.push({ id: p.id, auth: p.auth, team: 0 })
    }
  }
  players.push(newPlayer);
  const readPlayer = await getOrCreatePlayer({ auth: p.auth, name: p.name, conn: p.conn });
  newPlayer.elo = readPlayer.elo;
  
  // Load classification status
  try {
    const playerData = await db.get(
      "SELECT is_classified FROM players WHERE auth = ?",
      [p.auth]
    );
    newPlayer.isClassified = playerData?.is_classified === 1;
  } catch (e) {
    // Default to false if error
    newPlayer.isClassified = false;
  }
  
  // Update player name and last IP address (decode hex-encoded IP)
  const decodedIP = p.conn ? decodeHexIP(p.conn) : null;
  await db.run("UPDATE players SET name=?, last_ip=? WHERE auth=?", [p.name, decodedIP, p.auth]);
};
