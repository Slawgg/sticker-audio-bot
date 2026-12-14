
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { analyzeVideo } from "./probe.js";

const execFileAsync = promisify(execFile);

// Define o tamanho máximo permitido para o WebP: 950 KB.
const MAX_WEBP_SIZE = 950 * 1024;

// Prioriza a fluidez e reduz gradualmente a qualidade e o FPS.
function getEncodingOptions(duration) {
    if (duration <= 10) {
        return [
            { fps: 15, quality: 60 },
            { fps: 15, quality: 45 },
            { fps: 15, quality: 30 },
            { fps: 15, quality: 20 },
            { fps: 12, quality: 20 },
            { fps: 10, quality: 18 },
            { fps: 8, quality: 15 },
            { fps: 6, quality: 12 },
        ];
    }

    return [
        { fps: 15, quality: 30 },
        { fps: 15, quality: 20 },
        { fps: 12, quality: 20 },
        { fps: 10, quality: 18 },
        { fps: 8, quality: 15 },
        { fps: 8, quality: 12 },
        { fps: 6, quality: 10 },
        { fps: 5, quality: 8 },
    ];
}

// Executa um programa e devolve o resultado como texto.
function execute(command, args) {
    return execFileSync(command, args, {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
    });
}

// Executa o FFmpeg de maneira assíncrona.
async function executeFFmpeg(args) {
    try {
        await execFileAsync("ffmpeg", args, {
            windowsHide: true,
            maxBuffer: 10 * 1024 * 1024,
        });
    } catch (error) {
        logger.error(
            { err: error },
            "Erro durante a execução do FFmpeg."
        );

        throw error;
    }
}

// Verifica se os programas de processamento estão disponíveis.
export function checkMediaTools() {
    const ffmpegVersion = execute("ffmpeg", ["-version"]);
    const ffprobeVersion = execute("ffprobe", ["-version"]);
    const encoders = execute("ffmpeg", ["-hide_banner", "-encoders"]);

    const hasAnimatedWebp = /libwebp_anim/.test(encoders);
    const hasOpus = /libopus/.test(encoders);

    if (!hasAnimatedWebp) {
        throw new Error("Codificador libwebp_anim não encontrado.");
    }

    if (!hasOpus) {
        throw new Error("Codificador libopus não encontrado.");
    }

    logger.info({
        version: ffmpegVersion.split("\n")[0],
    }, "FFmpeg encontrado.");

    logger.info({
        version: ffprobeVersion.split("\n")[0],
    }, "FFprobe encontrado.");

    logger.info(
        "Codificadores WebP animado e Opus encontrados."
    );

    return true;
}

// Converte o vídeo priorizando a fluidez da animação.
async function createOptimizedWebp(filePath, webpPath, duration) {
    const encodingOptions = getEncodingOptions(duration);

    for (const option of encodingOptions) {
        await fs.rm(webpPath, { force: true });

        logger.info(
            {
                duration,
                fps: option.fps,
                quality: option.quality,
            },
            "Iniciando tentativa de conversão WebP."
        );

        await executeFFmpeg([
            "-y",
            "-i", filePath,
            "-vf",
            `fps=${option.fps},scale=512:512:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=512:512,setsar=1,format=yuva420p`,
            "-c:v", "libwebp_anim",
            "-lossless", "0",
            "-q:v", String(option.quality),
            "-compression_level", "5",
            "-loop", "0",
            "-an",
            webpPath,
        ]);

        const stats = await fs.stat(webpPath);

        logger.info(
            {
                size: stats.size,
                fps: option.fps,
                quality: option.quality,
                duration,
            },
            "Resultado da conversão WebP."
        );

        if (stats.size <= MAX_WEBP_SIZE) {
            logger.info(
                {
                    size: stats.size,
                    limit: MAX_WEBP_SIZE,
                    fps: option.fps,
                    quality: option.quality,
                },
                "WebP aprovado no limite de tamanho."
            );

            return {
                webpPath,
                size: stats.size,
                fps: option.fps,
                quality: option.quality,
            };
        }

        logger.warn(
            {
                size: stats.size,
                limit: MAX_WEBP_SIZE,
            },
            "WebP acima do limite. Tentando configuração mais leve."
        );
    }

    throw new Error(
        "Não foi possível gerar um WebP com tamanho inferior a 950 KB. Tente um vídeo mais curto ou com menos movimento."
    );
}

// Prepara o vídeo e o áudio separadamente.
export async function prepareMediaAssets(filePath) {
    const metadata = await analyzeVideo(filePath);

    if (metadata.duration > config.maxVideoSeconds) {
        throw new Error(
            `Vídeo excede o limite de ${config.maxVideoSeconds} segundos.`
        );
    }

    const outputFolder = path.resolve("temp", "processed");

    await fs.mkdir(outputFolder, { recursive: true });

    const baseName = path.parse(filePath).name;

    const uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const webpPath = path.join(
        outputFolder,
        `${baseName}-${uniqueId}.webp`
    );

    const audioPath = path.join(
        outputFolder,
        `${baseName}-${uniqueId}.ogg`
    );

    logger.info(
        { duration: metadata.duration },
        "Iniciando conversão para WebP animado."
    );

    const webpResult = await createOptimizedWebp(
        filePath,
        webpPath,
        metadata.duration
    );

    let finalAudioPath = null;

    if (metadata.hasAudio) {
        logger.info("Iniciando extração e conversão do áudio.");

        await executeFFmpeg([
            "-y",
            "-i", filePath,
            "-map", "0:a:0",
            "-vn",
            "-c:a", "libopus",
            "-b:a", "96k",
            "-vbr", "on",
            "-application", "audio",
            audioPath,
        ]);

        finalAudioPath = audioPath;
    }

    logger.info(
        {
            webpPath,
            audioPath: finalAudioPath,
            webpSize: webpResult.size,
            fps: webpResult.fps,
            quality: webpResult.quality,
        },
        "Preparação dos arquivos concluída."
    );

    return {
        webpPath,
        audioPath: finalAudioPath,
        metadata,
        webpSize: webpResult.size,
        fps: webpResult.fps,
        quality: webpResult.quality,
    };
}
