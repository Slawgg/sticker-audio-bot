
// Importa a ferramenta para executar comandos do sistema.
import { execFile } from "node:child_process";

// Importa a função para transformar operações em Promises.
import { promisify } from "node:util";

// Importa o sistema de registros.
import { logger } from "../utils/logger.js";

// Transforma execFile em uma função assíncrona.
const execFileAsync = promisify(execFile);

// Exporta a função responsável por analisar arquivos de vídeo.
export async function analyzeVideo(filePath) {
    try {
        // Executa o FFprobe para obter informações do arquivo.
        const { stdout } = await execFileAsync("ffprobe", [
            "-v", "error",
            "-show_streams",
            "-show_format",
            "-of", "json",
            filePath,
        ]);

        // Converte o resultado JSON em um objeto JavaScript.
        const metadata = JSON.parse(stdout);

        // Procura a faixa de vídeo.
        const videoStream = metadata.streams.find(
            (stream) => stream.codec_type === "video"
        );

        // Procura a faixa de áudio.
        const audioStream = metadata.streams.find(
            (stream) => stream.codec_type === "audio"
        );

        // Verifica se o arquivo contém vídeo.
        if (!videoStream) {
            throw new Error("O arquivo não contém uma faixa de vídeo.");
        }

        // Organiza as informações do vídeo e do áudio.
        const result = {
            duration: Number(metadata.format.duration),
            width: videoStream.width,
            height: videoStream.height,
            videoCodec: videoStream.codec_name,
            hasAudio: Boolean(audioStream),
            audioCodec: audioStream?.codec_name || null,
            audioDuration: audioStream?.duration
                ? Number(audioStream.duration)
                : null,
        };

        // Registra as informações encontradas.
        logger.info(result, "Análise do vídeo concluída.");

        // Retorna os dados do arquivo.
        return result;

    } catch (error) {
        // Registra o erro ocorrido durante a análise.
        logger.error({ err: error }, "Falha ao analisar o vídeo.");

        // Propaga o erro para quem chamou a função.
        throw error;
    }
}
