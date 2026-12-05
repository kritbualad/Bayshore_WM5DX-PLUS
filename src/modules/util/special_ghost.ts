import { Config } from "../../config";

export interface SpecialGhostConfig {
    enabled?: boolean;
    startAt: number | string;
    endAt: number | string;
    announcementEndAt?: number | string;
    carIds?: number[];
    rewardMaxiGold?: number;
    area?: number;
}

function toUnixSeconds(value: number | string | undefined, fallback: number): number {
    if (value === undefined || value === null || value === "") return fallback;
    if (typeof value === "number") return value > 20000000000 ? Math.floor(value / 1000) : Math.floor(value);
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric > 20000000000 ? Math.floor(numeric / 1000) : Math.floor(numeric);

    // Discord timestamps: <t:unix> and <t:unix:format>, for example
    // <t:1762786800:F>. Discord renders the format for users, but the
    // server only needs the Unix seconds between the markers.
    const discordTimestamp = value.match(/<t:(\d+)(?::[tTdDfFR])?>/i);
    if (discordTimestamp) return Number(discordTimestamp[1]);

    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : fallback;
}

export function getSpecialGhostConfig(): SpecialGhostConfig | null {
    const cfg = (Config.getConfig() as any).specialGhost as SpecialGhostConfig | undefined;
    if (!cfg || cfg.enabled === false) return null;
    return cfg;
}

export function getSpecialGhostSchedule(now = Math.floor(Date.now() / 1000)) {
    const cfg = getSpecialGhostConfig();
    if (!cfg) return null;
    const startAt = toUnixSeconds(cfg.startAt, 0);
    const endAt = toUnixSeconds(cfg.endAt, 0);
    const announcementEndAt = toUnixSeconds(cfg.announcementEndAt, startAt);
    return {
        startAt,
        endAt,
        announcementEndAt,
        active: startAt <= now && now <= endAt,
        carIds: Array.isArray(cfg.carIds) ? cfg.carIds.map(Number).filter(Number.isFinite) : [],
        rewardMaxiGold: Math.max(0, Number(cfg.rewardMaxiGold || 0)),
        area: Number.isFinite(Number(cfg.area)) ? Number(cfg.area) : 0,
    };
}

export function isSpecialGhostSelection(selectionMethod: unknown): boolean {
    return Number(selectionMethod) === 12; // GhostSelectionMethod.GHOST_SPECIAL
}
