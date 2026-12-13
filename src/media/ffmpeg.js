// Importa a função que permite executar comandos do sistema operacional.
import { execFileSync } from "node:child_process";

// Importa o sistema de registros do projeto.
import { logger } from "../utils/logger.js";

// Executa um programa e devolve o resultado como texto.
function execute(command, args) {
    // Executa o comando sem utilizar um terminal intermediário.
    return execFileSync(command, args, {
        // Define que o resultado será convertido para texto.
        encoding: "utf8",

        // Captura a saída normal e a saída de erros.
        stdio: ["ignore", "pipe", "pipe"],
    });
}

// Verifica se os programas de processamento de mídia estão disponíveis.
export function checkMediaTools() {
    // Obtém as informações de versão do FFmpeg.
    const ffmpegVersion = execute("ffmpeg", ["-version"]);

    // Obtém as informações de versão do FFprobe.
    const ffprobeVersion = execute("ffprobe", ["-version"]);

    // Consulta os codificadores disponíveis no FFmpeg.
    const encoders = execute("ffmpeg", ["-hide_banner", "-encoders"]);

    // Verifica a presença do codificador de WebP animado.
    const hasAnimatedWebp = /libwebp_anim/.test(encoders);

    // Verifica a presença do codificador Opus.
    const hasOpus = /libopus/.test(encoders);

    // Interrompe a inicialização se o WebP animado não estiver disponível.
    if (!hasAnimatedWebp) {
        throw new Error("Codificador libwebp_anim não encontrado.");
    }

    // Interrompe a inicialização se o Opus não estiver disponível.
    if (!hasOpus) {
        throw new Error("Codificador libopus não encontrado.");
    }

    // Registra a versão do FFmpeg encontrada.
    logger.info({
        version: ffmpegVersion.split("\n")[0],
    }, "FFmpeg encontrado.");

    // Registra a versão do FFprobe encontrada.
    logger.info({
        version: ffprobeVersion.split("\n")[0],
    }, "FFprobe encontrado.");

    // Confirma que os codificadores necessários estão disponíveis.
    logger.info("Codificadores WebP animado e Opus encontrados.");

    // Retorna verdadeiro para indicar que todas as verificações passaram.
    return true;
}