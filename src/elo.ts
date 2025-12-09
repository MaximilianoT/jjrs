import { db, Game } from "..";

const k = 30
const getp1 = (elo: number, enemyTeamElo: number) => 1 / (1 + 10 ** ((elo - enemyTeamElo) / 400));

const getAvgElo = (playerListWithElo: { elo: number }[]): number => {
  if (playerListWithElo.length == 0) {
    throw("There are no players with elo in one of the teams.")
  }
  return playerListWithElo
  .map(p => p.elo)
  .reduce((a,b) => a+b, 0)/playerListWithElo.length
}

export const changeElo = async (game: Game, winnerTeamId: TeamID) => {
  const holdPlayersWithElo = []
  // Check which players are in classification (not yet classified)
  const classificationPlayers = new Set<string>();
  
  for (const holdPlayer of game.holdPlayers) {
    const result = await db.get("SELECT elo, is_classified FROM players WHERE auth=?", [
        holdPlayer.auth,
    ]);
    holdPlayersWithElo.push({...holdPlayer, elo: result.elo })
    // Track players who are still in classification (not classified yet)
    if (result.is_classified === 0) {
      classificationPlayers.add(holdPlayer.auth);
    }
  }
  
  const loserTeamId = winnerTeamId == 1 ? 2 : 1
  const winners = holdPlayersWithElo.filter(p => p.team == winnerTeamId)
  const losers = holdPlayersWithElo.filter(p => p.team == loserTeamId)
  const winnerTeamElo = getAvgElo(winners)
  const loserTeamElo = getAvgElo(losers)
  
  // Classification boost multiplier: 1.33x (makes +15/-15 become +20/-20)
  const classificationBoost = 1.33;
  
  const changeLosers = losers.map(p => {
    const p1 = getp1(p.elo, winnerTeamElo)
    let change = -Math.round((k * (1 - p1)))
    // Boost ELO changes for players in classification
    if (classificationPlayers.has(p.auth)) {
      change = Math.round(change * classificationBoost);
    }
    if (isNaN(change)) { throw("Change is not a number.") }
    return { id: p.id, auth: p.auth, change }
  })
  const changeWinners = winners.map(p => {
    const p1 = getp1(p.elo, loserTeamElo)
    let change = Math.round((k * p1))
    // Boost ELO changes for players in classification
    if (classificationPlayers.has(p.auth)) {
      change = Math.round(change * classificationBoost);
    }
    if (isNaN(change)) { throw("Change is not a number.")}
    return { id: p.id, auth: p.auth, change }
  })
  const changeList = [...changeWinners, ...changeLosers]
  for (const changeTuple of changeList) {
    await db.run(`UPDATE players SET elo=elo+? WHERE auth=?`, [changeTuple.change, changeTuple.auth]);
  }
  return changeList
}
