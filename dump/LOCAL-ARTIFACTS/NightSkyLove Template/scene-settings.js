export const sceneSettings = {
    timings: {
        chargeDuration: 1000,
        burstDuration: 10000,
        resetSpeed: 0.04
    },
    burst: {
        implosionDelay: 350,
        particleCount: 100,
        distanceMin: 30,
        distanceMax: 120,
        durationMin: 1000,
        durationMax: 28000
    },
    colors: {
        backgroundDark: "#000000",
        skyDark: "#000000",
        skyLight: "#020613",
        nebula: "rgba(10, 20, 50, 0.12)",
        circleGlow: "#FFFFFF",
        moonFill: "#FCFDFE"
    },
    sky: {
        orbitDuration: "300s",
    },
    stars: {
        layers: [
            { count: 600, size: 1, opacity: 0.4 },
            { count: 300, size: 2, opacity: 0.7 },
            { count: 200, size: 3, opacity: 1.0 }
        ],
        twinkleDurationMin: 4,
        twinkleDurationMax: 10
    },
    moon: {
        size: "15vmin",
        pos: {
            desktop: { x: 63, y: 36 },
            tablet:  { x: 62, y: 37 },
            mobile:  { x: 61, y: 38 }
        }
    },
    envelope: {
        delay: 1200,
        duration: 3500,
        startScale: 0.1,
        pulseDuration: 3000,
        width: "320px",
        height: "220px",
        flipThreshold: 60
    },
    layout: {
        desktop: {
            stars: [
                { x: 50, y: 44 }, { x: 44, y: 47 },
                { x: 49, y: 51 }, { x: 41, y: 55 }, { x: 52, y: 56 }
            ],
        },
        tablet: {
            stars: [
                { x: 52, y: 43 }, { x: 45, y: 46 },
                { x: 50, y: 52 }, { x: 42, y: 57 }, { x: 52, y: 58 }
            ],
        },
        mobile: {
            stars: [
                { x: 48, y: 40 }, { x: 39, y: 45 },
                { x: 54, y: 50 }, { x: 41, y: 56 }, { x: 51, y: 60 }
            ],
        }
    },
    audio: {
        backgroundMusic: { src: 'assets/sounds/background.mp3', volume: 0.6, loop: true, preload: 'auto', enabled: true, fadeDuration: 2500 },
        unlockAccent: { src: 'assets/sounds/charge-start.mp3', volume: 0.4, loop: false, preload: 'auto', enabled: true }
    },
    dateSafeZones: [
        { x: 15, y: 15 }, { x: 45, y: 12 }, { x: 75, y: 18 },
        { x: 12, y: 70 }, { x: 50, y: 35 }, { x: 85, y: 40 },
        { x: 25, y: 85 }, { x: 55, y: 82 }, { x: 85, y: 85 },
        { x: 35, y: 25 }, { x: 65, y: 50 }, { x: 40, y: 65 }
    ],
};
