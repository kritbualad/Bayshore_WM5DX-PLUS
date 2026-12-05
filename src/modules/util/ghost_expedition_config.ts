import { prisma } from "../..";
import { Config } from "../../config";

function timestamp(value: number | string | undefined, fallback: number): number {
    if (value === undefined || value === null || value === "") return fallback;
    if (typeof value === "number") return Math.floor(value);
    if (/^\d+$/.test(value)) return Number(value);
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : fallback;
}

/**
 * Resolve the event advertised to the WM5 client.
 *
 * If Config.json contains ghostExpedition.enabled=true and a schedule, the
 * config is authoritative and is upserted into Prisma so participant rows can
 * keep their foreign-key relation. Omitting the section preserves the legacy
 * database-driven behaviour. Setting enabled=false hides the mode.
 */
export async function getGhostExpeditionEvent(requestedId = 0, now = Math.floor(Date.now() / 1000)) {
    const configured = Config.getConfig().ghostExpedition;
    if (configured?.enabled === false) return null;

    if (configured?.enabled === true) {
        const id = configured.ghostExpeditionId ?? 1;
        const startAt = timestamp(configured.startAt, now - 86400);
        const endAt = timestamp(configured.endAt, now + 31536000);
        const aftereventEndAt = timestamp(configured.aftereventEndAt, endAt);
        const opponentCountry = configured.opponentCountry || "JPN";

        await prisma.ghostExpeditionEvent.upsert({
            where: { ghostExpeditionId: id },
            update: { startAt, endAt, aftereventEndAt, opponentCountry },
            create: { ghostExpeditionId: id, startAt, endAt, aftereventEndAt, opponentCountry },
        });
    }

    if (requestedId) {
        const requested = await prisma.ghostExpeditionEvent.findFirst({
            where: { ghostExpeditionId: requestedId },
        });
        if (requested && requested.startAt <= now && requested.aftereventEndAt >= now) return requested;
    }

    return prisma.ghostExpeditionEvent.findFirst({
        where: { startAt: { lte: now }, aftereventEndAt: { gte: now } },
        orderBy: { startAt: "desc" },
    });
}
