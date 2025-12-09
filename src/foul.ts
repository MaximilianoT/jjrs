import { Game, room, PlayerAugmented, toAug, players } from "../index"
import { defaults, box, mapBounds } from "./settings"
import { sendMessage } from "./message"
import { recordCard } from "./db"

export const isPenalty = (victim: PlayerAugmented) => {
	const positiveX = Math.abs(victim.fouledAt.x)
	const isYInRange = Math.abs(victim.fouledAt.y) <= box.y
	const boxSide = victim.team == 1 ? 1 : -1
	const isInBox =
		positiveX >= box.x &&
		positiveX <= mapBounds.x &&
		Math.sign(victim.fouledAt.x) === boxSide
	const result = isYInRange && isInBox
	return result
}

export const checkFoul = async () => {
	room
		.getPlayerList()
		.filter((p) => p.team != 0 && toAug(p).sliding)
		.forEach((p) => {
			const ballPos = room.getBallPosition()
			const distToBall = Math.sqrt(
				(p.position.x - ballPos.x) ** 2 + (p.position.y - ballPos.y) ** 2,
			)
			if (distToBall < defaults.playerRadius + defaults.ballRadius + 0.1) {
				toAug(p).sliding = false
				return
			}
			const enemyTeam = p.team == 1 ? 2 : 1
			room
				.getPlayerList()
				.filter((pp) => pp.team == enemyTeam)
				.forEach((enemy) => {
					const dist = Math.sqrt(
						(p.position.x - enemy.position.x) ** 2 +
							(p.position.y - enemy.position.y) ** 2,
					)
					if (dist < defaults.playerRadius * 2 + 0.1) {
						handleSlide(toAug(p), toAug(enemy))
					}
				})
		})
}

const handleSlide = (slider: PlayerAugmented, victim: PlayerAugmented) => {
	if (victim.slowdown) {
		return
	}
	slider.sliding = false
	const sliderProps = room.getPlayerDiscProperties(slider.id)
	const victimProps = room.getPlayerDiscProperties(victim.id)
	const ballPos = room.getBallPosition()
	const ballDist = Math.sqrt(
		(slider.position.x - ballPos.x) ** 2 + (slider.position.y - ballPos.y) ** 2,
	)
	let cardsFactor = 0.7
	if (ballDist > 300) {
		cardsFactor += 1 // flagrant foul
		sendMessage(`Flagrant foul by ${slider.name}.`)
	}
	victim.fouledAt = { x: victimProps.x, y: victimProps.y }
	if (isPenalty(victim)) {
		cardsFactor += 0.3
	}
	const power = Math.max(
		Math.sqrt(sliderProps.xspeed ** 2 + sliderProps.yspeed ** 2) * 0.6,
		0.7,
	)
	const slowdown = power > 2.9 ? 0.045 * power : 0.032 * power
	const av = power > 2.7 ? "❌" : "🩹"
	room.setPlayerAvatar(victim.id, av)
	victim.slowdown = slowdown
	victim.slowdownUntil =
		new Date().getTime() +
		1000 * (5 ** power * (0.5 + 0.5 * Math.random() * Math.random()))
	victim.canCallFoulUntil = new Date().getTime() + 4000
	sendMessage(
		"You have been fouled. You can call foul by holding X in the next 4 seconds.",
		victim,
	)
	slider.foulsMeter += 0.7 * power * cardsFactor * (Math.random() * 0.2 + 0.9)
}

// Helper function to get base name without card emojis
const getBaseName = (name: string): string => {
	// Remove card emojis from the end of the name
	let baseName = name.trim();
	if (baseName.endsWith("🟨")) {
		baseName = baseName.slice(0, -1).trim();
	} else if (baseName.endsWith("🟥")) {
		baseName = baseName.slice(0, -1).trim();
	}
	return baseName;
}

// Helper function to add card indicator to player name
// If player already has a yellow card and gets a red card, replace yellow with red
const addCardToName = (p: PlayerAugmented, cardEmoji: string) => {
	const baseName = getBaseName(p.name);
	// If adding red card and name already has yellow, just replace it
	if (cardEmoji === "🟥" && p.name.endsWith("🟨")) {
		p.name = `${baseName}${cardEmoji}`;
	} else if (!p.name.endsWith(cardEmoji)) {
		// Only add if not already present
		p.name = `${baseName}${cardEmoji}`;
	}
}

export const announceCards = (game: Game) => {
	players
		.filter((p) => p.team != 0)
		.forEach((p) => {
			if (p.foulsMeter > p.cardsAnnounced) {
				if (p.foulsMeter > 1 && p.foulsMeter < 2) {
					room.setPlayerAvatar(p.id, "🟨")
					addCardToName(p, "🟨");
					sendMessage("🟨 Yellow card for " + p.name)
					// Record yellow card in database
					if (p.auth) {
						recordCard(p.auth, "yellow", p.foulsMeter).catch(e => 
							console.log("Error recording yellow card:", e)
						);
					}
				} else if (p.foulsMeter >= 2) {
					room.setPlayerAvatar(p.id, "🟥")
					room.setPlayerTeam(p.id, 0)
					addCardToName(p, "🟥");
					sendMessage("🟥 Red card for " + p.name)
					// Record red card in database
					if (p.auth) {
						recordCard(p.auth, "red", p.foulsMeter).catch(e => 
							console.log("Error recording red card:", e)
						);
					}
				}
				p.cardsAnnounced = p.foulsMeter
			}
		})
}

// Clean card indicators from all player names (called after match finishes)
export const cleanCardIndicators = () => {
	players.forEach((p) => {
		const baseName = getBaseName(p.name);
		if (p.name !== baseName) {
			p.name = baseName;
		}
	});
}
