import { Application } from "express";
import { Module } from "../module";
import { Config } from "../config";
import { prisma } from "..";
import Long from "long";

// Import Proto
import * as wm from "../wmmt/wm5.proto";
import * as wmsrv from "../wmmt/service.proto";

// Import Util
import * as common from "./util/common";
import * as ranking from "./resource/ranking";


export default class ResourceModule extends Module {
    register(app: Application): void {

        // Place List
        app.get('/resource/place_list', async (req, res) => {
            console.log('place list');
            let places: wm.wm5.protobuf.Place[] = [];
            places.push(new wm.wm5.protobuf.Place({
                placeId: Config.getConfig().placeId || 'JPN0123',
                regionId: Number(Config.getConfig().regionId) || 1,
                shopName: Config.getConfig().shopName || 'Bayshore',
                country: Config.getConfig().country || 'JPN'
            }));

            let checkPlaceList = await prisma.placeList.findFirst({
                where:{ placeId: Config.getConfig().placeId }
            })

            if(!(checkPlaceList)) {
                await prisma.placeList.create({
                    data:{
                        placeId: Config.getConfig().placeId || 'JPN0123',
                        regionId: Number(Config.getConfig().regionId) || 1,
                        shopName: Config.getConfig().shopName || 'Bayshore',
                        country: Config.getConfig().country || 'JPN'
                    }
                })
            }
            let message = wm.wm5.protobuf.PlaceList.encode({places});
            common.sendResponse(message, res);
        })

        // Get Ranking data for attract screen (TA, Ghost, VS)
        app.get('/resource/ranking', async (req, res) => {
            console.log('ranking');
            let lists: wmsrv.wm5.protobuf.Ranking.List[] = [];
            let rankingTA = await ranking.getTimeAttackRanking();
            lists.push( ...rankingTA.lists );
            let rankingVSOutrun = await ranking.getVSOutrunRanking();
            lists.push( ...rankingVSOutrun.lists );
            let rankingGhostTrophies = await ranking.getGhostTrophiesRanking();
            lists.push( ...rankingGhostTrophies.lists );
            let message = wmsrv.wm5.protobuf.Ranking.encode({lists});
            common.sendResponse(message, res);
        })

        // File List
        app.get('/resource/file_list', async (req, res) => {
            console.log('file_list');
			let msg = { error: wm.wm5.protobuf.ErrorCode.ERR_SUCCESS, files: null, interval: null }
			let message = wm.wm5.protobuf.FileList.encode(msg);
            common.sendResponse(message, res);
		})

        // Ghost List
        app.get('/resource/ghost_list', async (req, res) => {
            console.log('ghost_list');
            let msg = { error: wmsrv.wm5.protobuf.ErrorCode.ERR_SUCCESS, ghosts: null };
            let message = wmsrv.wm5.protobuf.GhostList.encode(msg);
            common.sendResponse(message, res);
		})

		// Car Summary
		//
		// The game sends last_played_place_id as a public place/country string
		// (for example, JPN or JPN0123), while Car.lastPlayedPlaceId stores the
		// internal PlaceList.id. Filter through the relation instead of
		// converting the value to a hard-coded database id. This makes every
		// configured placeId and country work, not only JPN.
		app.get('/resource/car_summary', async (req, res) => {
			try {
				const queryValue = (value: unknown): string | undefined => {
					if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : undefined;
					return typeof value === 'string' ? value : undefined;
				};

				const numberQuery = (value: unknown): number | undefined => {
					const parsed = Number(queryValue(value));
					return Number.isFinite(parsed) ? parsed : undefined;
				};

				const lastPlayedPlaceId = queryValue(
					req.query.last_played_place_id ?? req.query.lastPlayedPlaceId
				);
				const regionId = numberQuery(req.query.region_id ?? req.query.regionId);
				const ghostLevel = numberQuery(req.query.ghost_level ?? req.query.ghostLevel);
				const manufacturer = numberQuery(req.query.manufacturer);
				const model = numberQuery(req.query.model);
				const name = queryValue(req.query.name);
				const searchCode = queryValue(req.query.search_code ?? req.query.searchCode);

				const where: any = {};
				if (regionId !== undefined) where.regionId = regionId;
				if (ghostLevel !== undefined) where.ghostLevel = ghostLevel;
				if (manufacturer !== undefined) where.manufacturer = manufacturer;
				if (model !== undefined) where.model = model;
				if (name !== undefined) where.name = name;
				if (searchCode !== undefined) where.searchCode = searchCode;
				if (lastPlayedPlaceId !== undefined) {
					where.lastPlayedPlace = {
						OR: [
							{ placeId: lastPlayedPlaceId },
							{ country: lastPlayedPlaceId }
						]
					};
				}

				const cars = await prisma.car.findMany({
					where,
					include: {
						gtWing: true,
						lastPlayedPlace: true
					}
				});

				// Prisma returns BigInt for stLoseBits, whereas protobufjs expects
				// a number/string/Long-compatible value for int64 fields.
				const responseCars = cars.map((car) => ({
					...car,
					stLoseBits: Long.fromString(car.stLoseBits.toString())
				}));

				console.log(`car_summary: ${responseCars.length} car(s), last_played_place_id=${lastPlayedPlaceId ?? '*'}`);
				const message = wmsrv.wm5.protobuf.CarSummary.encode({
					hitCount: responseCars.length,
					cars: responseCars
				});
				common.sendResponse(message, res);
			} catch (e) {
				console.error('car_summary failed:', e);
				res.sendStatus(500);
			}
		})

        // Car Summary Count
        app.get('/resource/car_summary_count', async (req, res) => {
            try {
                console.log('car_summary_count: Feature currently disabled');
                res.sendStatus(404);
            } catch(e) {
                res.sendStatus(500);
            }
        })
    }
}
