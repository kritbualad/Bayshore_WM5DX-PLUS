import { Application } from "express";
import { Module } from "../module";
import { prisma } from "..";
import * as wm from "../wmmt/wm5.proto";
import * as common from "./util/common";
import { getGhostExpeditionEvent } from "./util/ghost_expedition_config";
import * as protobuf from "protobufjs/minimal";

function toCarEntry(car: any, score = 0) {
    return {
        name: car.name,
        level: car.level,
        title: car.title,
        model: car.model,
        visualModel: car.visualModel,
        defaultColor: car.defaultColor,
        score,
    };
}

async function getOrCreateParticipant(ghostExpeditionId: number, carId: number) {
    let participant = await prisma.ghostExpeditionParticipant.findFirst({ where: { ghostExpeditionId, carId } });
    if (!participant) {
        try {
            participant = await prisma.ghostExpeditionParticipant.create({
                data: { ghostExpeditionId, carId, updatedAt: Math.floor(Date.now() / 1000) },
            });
        } catch (error) {
            participant = await prisma.ghostExpeditionParticipant.findFirst({ where: { ghostExpeditionId, carId } });
            if (!participant) throw error;
        }
    }
    return participant;
}

async function getOrCreateWantedCars(ghostExpeditionId: number, opponentCountry: string, ownCar: any) {
    const now = Math.floor(Date.now() / 1000);
    await prisma.ghostExpeditionWantedCar.updateMany({
        where: { ghostExpeditionId, locked: true, lockTime: { lte: now } },
        data: { locked: false, lockTime: 0 },
    });

    let wanted = await prisma.ghostExpeditionWantedCar.findMany({
        where: { ghostExpeditionId },
        include: { car: { include: { gtWing: true, lastPlayedPlace: true } } },
        orderBy: { bonus: "desc" },
        take: 10,
    });
    if (wanted.length > 0) return wanted;

    const excludeOwner = ownCar ? { NOT: { userId: ownCar.userId } } : {};
    let sourceCars = await prisma.car.findMany({
        where: { country: opponentCountry, ...excludeOwner },
        take: 3,
        orderBy: { lastPlayedAt: "desc" },
        include: { gtWing: true, lastPlayedPlace: true },
    });
    if (sourceCars.length === 0) {
        sourceCars = await prisma.car.findMany({
            where: excludeOwner,
            take: 3,
            orderBy: { lastPlayedAt: "desc" },
            include: { gtWing: true, lastPlayedPlace: true },
        });
    }
    for (let i = 0; i < sourceCars.length; i++) {
        await prisma.ghostExpeditionWantedCar.create({
            data: {
                carId: sourceCars[i].carId,
                ghostExpeditionId,
                bonus: 100 + i * 100,
                numOfHostages: 1,
                defeatedMeCount: 1,
                hostage: ownCar?.carId ?? null,
                area: sourceCars[i].regionId ?? 0,
            },
        });
    }
    return prisma.ghostExpeditionWantedCar.findMany({
        where: { ghostExpeditionId },
        include: { car: { include: { gtWing: true, lastPlayedPlace: true } } },
        orderBy: { bonus: "desc" },
        take: 10,
    });
}

// Legacy LockWantedRequest: field 1 wantedId (uint32), field 2 lockTime (uint32).
function decodeLockWantedRequest(data: Buffer) {
    let offset = 0, wantedId = 0, lockTime = 0;
    const readVarint = () => {
        let value = 0, shift = 0;
        while (offset < data.length) {
            const byte = data[offset++];
            value |= (byte & 0x7f) << shift;
            if ((byte & 0x80) === 0) return value >>> 0;
            shift += 7;
            if (shift > 35) break;
        }
        return 0;
    };
    while (offset < data.length) {
        const key = readVarint();
        const field = key >>> 3, wire = key & 7;
        if (wire === 0) {
            const value = readVarint();
            if (field === 1) wantedId = value;
            if (field === 2) lockTime = value;
        } else if (wire === 2) offset += readVarint();
        else if (wire === 1) offset += 8;
        else if (wire === 5) offset += 4;
        else break;
    }
    return { wantedId, lockTime };
}

interface ExpeditionPath { area: number; ramp: number; path: number; }

function mapExpeditionPath(path: number): ExpeditionPath {
    if (path >= 10 && path <= 15) return { area: 1, ramp: 4, path };
    if (path >= 16 && path <= 17) return { area: 2, ramp: 6, path };
    if (path >= 18 && path <= 19) return { area: 3, ramp: 8, path };
    if (path >= 20 && path <= 26) return { area: 4, ramp: 10, path };
    if (path >= 27 && path <= 33) return { area: 5, ramp: 14, path };
    if (path >= 34 && path <= 37) return { area: 6, ramp: 18, path };
    if (path >= 38 && path <= 48) return { area: 7, ramp: 21, path };
    if (path === 49) return { area: 8, ramp: 25, path };
    if (path >= 50 && path <= 53) return { area: 9, ramp: 26, path };
    if (path >= 54 && path <= 55) return { area: 10, ramp: 27, path };
    if (path >= 58 && path <= 61) return { area: 11, ramp: 29, path };
    if (path >= 62 && path <= 63) return { area: 12, ramp: 33, path };
    if (path >= 64 && path <= 65) return { area: 13, ramp: 35, path };
    if (path >= 56 && path <= 57) return { area: 18, ramp: 37, path };
    return { area: 0, ramp: 0, path: 0 };
}

// The current 5DX+ generated request has no `path` member, while the legacy
// client may append field 3. Read all uint32 fields without rejecting either.
function decodeExpeditionRequest(data: Buffer) {
    let offset = 0;
    const values: Record<number, number> = {};
    const readVarint = () => {
        let value = 0, shift = 0;
        while (offset < data.length) {
            const byte = data[offset++];
            value |= (byte & 0x7f) << shift;
            if ((byte & 0x80) === 0) return value >>> 0;
            shift += 7;
            if (shift > 35) break;
        }
        return 0;
    };
    while (offset < data.length) {
        const key = readVarint();
        const field = key >>> 3, wire = key & 7;
        if (wire === 0) values[field] = readVarint();
        else if (wire === 2) offset += readVarint();
        else if (wire === 1) offset += 8;
        else if (wire === 5) offset += 4;
        else break;
    }
    return { ghostExpeditionId: values[1] || 0, carId: values[2] || 0, path: values[3] || 0 };
}

function encodeTargetByPathResponse() {
    const response = protobuf.Writer.create().uint32(8).int32(0);
    const paths = [0, 10, 16, 18, 20, 27, 34, 38, 49, 50, 54, 58, 62, 64, 56];
    for (const path of paths) {
        const mapped = mapExpeditionPath(path);
        response.uint32(18).fork().uint32(8).uint32(mapped.area).uint32(16).uint32(mapped.path).ldelim();
    }
    return response.uint32(24).int32(4); // PATH_NORMAL in legacy.
}

export default class GhostExpeditionModule extends Module {
    register(app: Application): void {
        app.post("/method/load_ghost_expedition_info", async (req, res) => {
            const body = wm.wm5.protobuf.LoadGhostExpeditionInfoRequest.decode(req.body);
            const event = await getGhostExpeditionEvent(body.ghostExpeditionId);
            if (!event) {
                common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionInfoResponse.encode({ error: wm.wm5.protobuf.ErrorCode.ERR_NOT_FOUND, localScore: 0 }), res);
                return;
            }
            const participant = await getOrCreateParticipant(event.ghostExpeditionId, body.carId);
            common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionInfoResponse.encode({
                error: wm.wm5.protobuf.ErrorCode.ERR_SUCCESS,
                sugorokuPoint: participant.sugorokuPoint,
                score: participant.score,
                localScore: participant.localScore,
                consecutiveLosses: participant.consecutiveLosses,
                rescuedSugorokuPoint: participant.rescuedSugorokuPoint,
                rescuers: [],
                recentWinners: [],
                aftereventBattledCars: [],
            }), res);
        });

        app.post("/method/load_ghost_expedition_target_by_path", async (req, res) => {
            const request = decodeExpeditionRequest(Buffer.from(req.body));
            const event = await getGhostExpeditionEvent(request.ghostExpeditionId);
            if (!event) {
                common.sendResponse(protobuf.Writer.create().uint32(8).int32(wm.wm5.protobuf.ErrorCode.ERR_NOT_FOUND), res);
                return;
            }
            console.log(`[VSORG] target_by_path event=${event.ghostExpeditionId} car=${request.carId}`);
            common.sendResponse(encodeTargetByPathResponse(), res);
        });

        app.post("/method/load_ghost_expedition_targets", async (req, res) => {
            const rawRequest = decodeExpeditionRequest(Buffer.from(req.body));
            const body = wm.wm5.protobuf.LoadGhostExpeditionTargetsRequest.decode(req.body);
            const mappedPath = mapExpeditionPath(rawRequest.path);
            const event = await getGhostExpeditionEvent(body.ghostExpeditionId);
            if (!event) {
                common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionTargetsResponse.encode({ error: wm.wm5.protobuf.ErrorCode.ERR_NOT_FOUND, candidates: [], wantedCars: [] }), res);
                return;
            }

            const ownCar = await prisma.car.findFirst({ where: { carId: body.carId }, include: { gtWing: true, lastPlayedPlace: true } });
            const wantedRows = (await getOrCreateWantedCars(event.ghostExpeditionId, event.opponentCountry, ownCar)).filter((row) => rawRequest.path === 0 || row.area === mappedPath.area);
            const wantedIds = wantedRows.map((row) => row.carId);
            const excludeOwner = ownCar ? { NOT: { userId: ownCar.userId } } : {};
            const excludeWanted = wantedIds.length > 0 ? { carId: { notIn: wantedIds } } : {};
            let candidateCars = await prisma.car.findMany({
                where: { country: event.opponentCountry, ...excludeOwner, ...excludeWanted },
                include: { gtWing: true, lastPlayedPlace: true }, take: 5,
                orderBy: { lastPlayedAt: "desc" },
            });
            if (candidateCars.length === 0) {
                candidateCars = await prisma.car.findMany({
                    where: { ...excludeOwner, ...excludeWanted },
                    include: { gtWing: true, lastPlayedPlace: true }, take: 5,
                    orderBy: { lastPlayedAt: "desc" },
                });
            }
            if (candidateCars.length === 0 && ownCar) candidateCars = [ownCar as any];

            const candidates = candidateCars.map((car) => ({
                car, area: rawRequest.path === 0 ? (car.regionId ?? 0) : mappedPath.area, ramp: mappedPath.ramp,
                nonhuman: ownCar?.carId === car.carId,
                type: wm.wm5.protobuf.GhostType.GHOST_REGION,
            }));
            const wantedCars = wantedRows.map((row) => ({
                ghost: {
                    car: row.car,
                    area: rawRequest.path === 0 ? row.area : mappedPath.area,
                    ramp: mappedPath.ramp,
                    nonhuman: false,
                    type: wm.wm5.protobuf.GhostType.GHOST_REGION,
                },
                wantedId: row.carId,
                bonus: row.bonus,
                numOfHostages: row.numOfHostages,
                hostage: ownCar ? toCarEntry(ownCar, row.bonus) : undefined,
            }));

            console.log(`[VSORG] targets=${candidates.length} wanted=${wantedCars.length} event=${event.ghostExpeditionId}`);
            common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionTargetsResponse.encode({
                error: wm.wm5.protobuf.ErrorCode.ERR_SUCCESS,
                candidates,
                wantedCars,
            }), res);
        });

        app.post("/method/load_ghost_expedition_result", async (req, res) => {
            const body = wm.wm5.protobuf.LoadGhostExpeditionResultRequest.decode(req.body);
            const event = await getGhostExpeditionEvent(body.ghostExpeditionId);
            if (!event) {
                common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionResultResponse.encode({ error: wm.wm5.protobuf.ErrorCode.ERR_NOT_FOUND, score: 0, localScore: 0, localRanking: [] }), res);
                return;
            }
            const participant = await getOrCreateParticipant(event.ghostExpeditionId, body.carId);
            const topParticipants = await prisma.ghostExpeditionParticipant.findMany({
                where: { ghostExpeditionId: event.ghostExpeditionId }, orderBy: { score: "desc" }, take: 10, include: { car: true },
            });
            common.sendResponse(wm.wm5.protobuf.LoadGhostExpeditionResultResponse.encode({
                error: wm.wm5.protobuf.ErrorCode.ERR_SUCCESS,
                score: participant.score,
                localScore: participant.localScore,
                localRanking: topParticipants.map((p, i) => ({ rank: i + 1, score: p.score, car: p.car })),
            }), res);
        });

        app.post("/method/lock_wanted", async (req, res) => {
            const body = decodeLockWantedRequest(Buffer.from(req.body));
            const now = Math.floor(Date.now() / 1000);
            await prisma.ghostExpeditionWantedCar.updateMany({
                where: { locked: true, lockTime: { lt: now } },
                data: { locked: false, lockTime: 0 },
            });
            if (body.wantedId > 0) {
                await prisma.ghostExpeditionWantedCar.updateMany({
                    where: { carId: body.wantedId },
                    data: body.lockTime > 0 ? { locked: true, lockTime: now + 600 } : { locked: false, lockTime: 0 },
                });
            }
            // LockWantedResponse.error = field 1, enum ERR_SUCCESS = 0.
            const response = protobuf.Writer.create().uint32(8).uint32(0);
            common.sendResponse(response, res);
        });
    }
}
