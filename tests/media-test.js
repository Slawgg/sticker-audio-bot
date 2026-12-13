
// Importa a função responsável por preparar vídeo e áudio.
import { prepareMediaAssets } from "../src/media/ffmpeg.js";

// Importa a função de análise dos vídeos.
import { analyzeVideo } from "../src/media/probe.js";

// Importa ferramentas para trabalhar com caminhos.
import path from "node:path";

// Define o vídeo que será utilizado no teste.
const videoPath = path.resolve(
    "temp",
    "video-1797182159893.mp4"
);

// Executa o teste de processamento.
async function runMediaTest() {
    try {
        // Analisa o vídeo original.
        const metadata = await analyzeVideo(videoPath);

        // Exibe as informações encontradas.
        console.log("\nInformações do vídeo:");
        console.log(metadata);

        // Prepara os arquivos de vídeo e áudio.
        const result = await prepareMediaAssets(videoPath);

        // Exibe os caminhos dos arquivos gerados.
        console.log("\nArquivos gerados:");
        console.log("WebP:", result.webpPath);
        console.log("Áudio:", result.audioPath);

        // Informa que o teste terminou corretamente.
        console.log("\nTeste de processamento concluído!");

    } catch (error) {
        // Exibe o erro ocorrido durante o teste.
        console.error("\nFalha no teste:", error);
    }
}

// Inicia o teste.
runMediaTest();
