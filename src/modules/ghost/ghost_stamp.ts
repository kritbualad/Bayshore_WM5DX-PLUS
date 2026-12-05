import { prisma } from "../..";

// Import Proto
import * as wm from "../../wmmt/wm5.proto";

// Import Util
import * as ghost_get_area_from_path from "./ghost_util/ghost_get_area_from_path";

interface StampOpponent {
    carId: number;
    result: number;
    path?: number;
    area?: number;
}

function getStampOpponents(body: wm.wm5.protobuf.SaveGameResultRequest): StampOpponent[] {
    const result: any = body.rgResult;
    if (!result) return [];

    // WMMT6/legacy clients send opponents[]. The WM5 client sends one
    // opponentCarId. Accept both wire shapes so no Stamp Target is lost.
    if (Array.isArray(result.opponents)) {
        return result.opponents
            .filter((opponent: any) => opponent && Number(opponent.carId) > 0)
            .map((opponent: any) => ({
                carId: Number(opponent.carId),
                result: Number(opponent.result || 0),
                path: opponent.path,
                area: opponent.area
            }));
    }

    if (Number(result.opponentCarId) > 0) {
        return [{
            carId: Number(result.opponentCarId),
            result: Number(result.result || 0),
            path: result.path,
            area: result.area
        }];
    }

    return [];
}

async function getArea(opponent: StampOpponent): Promise<number> {
    const pathOrArea = opponent.path || opponent.area || 0;
    if (!pathOrArea) return 0;

    try {
        const area = await ghost_get_area_from_path.getArea(pathOrArea);
        return Number(area.area) || 0;
    } catch {
        return Number(opponent.area) || 0;
    }
}

export async function sendStamp(body: wm.wm5.protobuf.SaveGameResultRequest) {
    if (!body.rgResult || !body.car || !body.car.userId) return;

    const sender = await prisma.car.findFirst({
        where: { carId: body.carId },
        select: { rgStamp: true }
    });
    if (!sender) return;

    const rgStamp = Number((body.rgResult as any).rgStamp) || sender.rgStamp || 1;
    const date = Math.floor(Date.now() / 1000);

    for (const opponent of getStampOpponents(body)) {
        const checkCar = await prisma.car.findFirst({
            where: {
                carId: opponent.carId,
                NOT: { userId: body.car.userId }
            },
            select: { carId: true }
        });
        if (!checkCar) continue;

        const existingTarget = await prisma.carStampTarget.findFirst({
            where: {
                carId: body.carId,
                stampTargetCarId: opponent.carId
            }
        });
        if (existingTarget) continue;

        const area = await getArea(opponent);
        await prisma.carChallenger.create({
            data: {
                carId: opponent.carId,
                challengerCarId: body.carId,
                stamp: rgStamp,
                result: opponent.result,
                area,
                lastPlayedAt: date
            }
        });
        await prisma.carStampTarget.create({
            data: {
                carId: body.carId,
                stampTargetCarId: opponent.carId,
                returnCount: 0,
                locked: false,
                recommended: true
            }
        });
        console.log(`[STAMP] sent from car ${body.carId} to car ${opponent.carId}`);
    }
}

export async function shuttleReturnStamp(body: wm.wm5.protobuf.SaveGameResultRequest) {
    if (!body.rgResult || !body.car || !body.car.userId) return;

    const sender = await prisma.car.findFirst({
        where: { carId: body.carId },
        select: { rgStamp: true }
    });
    if (!sender) return;

    const rgStamp = Number((body.rgResult as any).rgStamp) || sender.rgStamp || 1;
    const date = Math.floor(Date.now() / 1000);

    for (const opponent of getStampOpponents(body)) {
        const checkCar = await prisma.car.findFirst({
            where: {
                carId: opponent.carId,
                NOT: { userId: body.car.userId }
            },
            select: { carId: true }
        });
        if (!checkCar) continue;

        const incomingTarget = await prisma.carStampTarget.findFirst({
            where: {
                carId: opponent.carId,
                stampTargetCarId: body.carId,
                recommended: true
            }
        });
        if (incomingTarget) {
            await prisma.carStampTarget.update({
                where: { id: incomingTarget.id },
                data: {
                    returnCount: incomingTarget.returnCount + 1,
                    locked: false,
                    recommended: false
                }
            });
        }

        const returnedChallenge = await prisma.carChallenger.findFirst({
            where: {
                carId: opponent.carId,
                challengerCarId: body.carId
            }
        });
        if (returnedChallenge) {
            await prisma.carChallenger.update({
                where: { id: returnedChallenge.id },
                data: {
                    stamp: rgStamp,
                    result: opponent.result,
                    area: await getArea(opponent),
                    lastPlayedAt: date
                }
            });
        }

        const sentTarget = await prisma.carStampTarget.findFirst({
            where: {
                carId: body.carId,
                stampTargetCarId: opponent.carId,
                recommended: false
            }
        });
        if (sentTarget) {
            await prisma.carStampTarget.update({
                where: { id: sentTarget.id },
                data: { locked: false, recommended: true }
            });
        }
    }
}
