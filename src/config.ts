import fs from 'fs';

export interface ConfigFile 
{
    placeId: string;
    shopName: string;
    shopNickname: string;
    regionId: number;
    country: string;
    regionName: string;
    serverIp?: string;
    gameOptions: GameOptions;
    unix?: UnixOptions;
    notices?: string[];
    sentryDsn?: string;
    screenshotDirectory?: string;
    specialGhost?: {
        enabled?: boolean;
        startAt: number | string;
        endAt: number | string;
        announcementEndAt?: number | string;
        carIds?: number[];
        rewardMaxiGold?: number;
        area?: number;
    };
    ghostExpedition?: {
        enabled?: boolean;
        ghostExpeditionId?: number;
        startAt?: number | string;
        endAt?: number | string;
        aftereventEndAt?: number | string;
        opponentCountry?: string;
    };
}

export interface UnixOptions 
{
    setuid: number;
    setgid: number;
}

export interface GameOptions 
{

    // If set to 1, all gift cars (i.e. S2000, S660, etc. will be fully tuned.)
    // If set to 0, they will be left at their default tune (i.e. stock, basic tune, etc.)
    giftCarsFullyTuned: number;
    
    // If set to 1, the scratch game will be enabled and the player 
    // will be allowed to scratch boxes once every day. If this is 
    // set to 0, the scratch sheet will always be unavailable, 
    // however previously recieved items (or items provided by 
    // grantAllScratchRewards) will still be available. If the 
    // value is set to 2, there will be no limits on the number 
    // of times the player can scratch daily.
    scratchEnabled: number;
    
    // If set to 0, the standard scratch sheets (Same as the actual game)
    // will be available in order, e.g. R2, Corolla, and so on. 
    
    // If it is set to 1, random scratch sheets will be generated 
    // (with 1 scratch car, 25 window stickers, and 24 versus markers infinitely.)

    // OPTION 1 IS IN PROGRESS! PLEASE USE OPTION 2 FOR NOW!
    scratchType: number;

    // Amount of full-tunes to grant to newly registered cards
    grantFullTuneTicketToNewUsers: number;

    // Give meter reward every n*100 play
    giveMeterReward: number; // 1 is on, 0 is off

    // if the new card is not in the User table
    // set this option to 1 will not create a new card
    // and prevent new card registration
    newCardsBanned: number; // 1 is on, 0 is off

    // Custom grant options for new cars
    giftCarsTicketToNewUsers: number;
    grantMeterToNewcar?: number;
    grantNameplateToNewcar?: number;
    grantCustomcolorTonewCar?: number;
    grantAerofullsetTonewCar?: number;
    grantAeroTonewCar?: number;
    grantBonnetTonewCar?: number;
    grantWingTonewCar?: number;
    grantWheelTonewCar?: number;
    grantMirrorTonewCar?: number;
    grantNeonTonewCar?: number;
    grantTrunkTonewCar?: number;
    grantNumberplateTonewCar?: number;
    grantGTWingTonewCar?: number;
    grantAuraVSTonewCar?: number;
    grantWindowsDecorationTonewCar?: number;
    grantRivalMarkerTonewCar?: number;
    grantStampTonewCar?: number;
    grantBGMTonewCar?: number;

    // Native WMMT 5DX+ category names. These are preferred over the
    // historical grant* aliases above.
    grantWheelToNewCar?: number;
    grantAeroToNewCar?: number;
    grantStickerToNewCar?: number;
    grantSpecialStickerToNewCar?: number;
    grantMiniStickerToNewCar?: number;
    grantAuraMotifToNewCar?: number;
    grantNamePlateToNewCar?: number;
    grantNameFrameToNewCar?: number;
    grantNumberToNewCar?: number;
    grantCharEffectToNewCar?: number;
    grantMotionEffectToNewCar?: number;
    grantBgmTrackToNewCar?: number;
    grantSideStickerToNewCar?: number;
    grantRoofStickerToNewCar?: number;
    grantTeamDecorationToNewCar?: number;
    grantRivalMarkerToNewCar?: number;
    grantStampToNewCar?: number;
    grantTerminalBackgroundToNewCar?: number;

    // List of CarItem rewards to grant when a new car is registered.
    createCarRewards?: Array<{ category: number; itemId: number; amount: number }>;

    // If set to 1, grant all configured Dress-up Parts to every newly
    // registered car. The limits object uses CarItem category IDs as keys.
    unlockAllDressUpParts?: number;
    dressUpItemLimits?: { [category: string]: number };
    dressUpItemIds?: { [category: string]: number[] };
}

export class Config 
{
    private static cfg: ConfigFile;

    static load() 
    {
        console.log('Loading config file...');
        let cfg = fs.readFileSync('./config.json', 'utf-8');
        let json = JSON.parse(cfg);
        this.cfg = json as ConfigFile;
    }

    static getConfig(): ConfigFile 
    {
        if (!this.cfg)
            this.load();
        
        return this.cfg;
    }
}
