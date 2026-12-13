
// Importa a função de download de mídia do Baileys.
import { downloadContentFromMessage } from "@whiskeysockets/baileys";

// Importa funções para manipular arquivos.
import fs from "node:fs/promises";

// Importa ferramentas para trabalhar com caminhos.
import path from "node:path";

// Importa a função que analisa os vídeos.
import { analyzeVideo } from "./probe.js";

// Define a pasta de armazenamento temporário.
const TEMP_FOLDER = path.resolve("temp");

// Exporta a função responsável por baixar e analisar o vídeo citado.
export async function downloadQuotedVideo(message) {
    // Obtém as informações da mensagem citada.
    const contextInfo =
        message.message?.extendedTextMessage?.contextInfo;

    // Obtém o conteúdo da mensagem respondida.
    const quotedMessage = contextInfo?.quotedMessage;

    // Identifica o vídeo dentro da mensagem citada.
    const videoMessage = quotedMessage?.videoMessage;

    // Verifica se a mensagem citada contém um vídeo.
    if (!videoMessage) {
        throw new Error("A mensagem citada não contém um vídeo.");
    }

    // Garante que a pasta temporária exista.
    await fs.mkdir(TEMP_FOLDER, { recursive: true });

    // Inicia o download do conteúdo do vídeo.
    const stream = await downloadContentFromMessage(
        videoMessage,
        "video"
    );

    // Cria uma lista para armazenar os fragmentos recebidos.
    const chunks = [];

    // Percorre os fragmentos do vídeo baixado.
    for await (const chunk of stream) {
        chunks.push(chunk);
    }

    // Reúne os fragmentos em um único arquivo de dados.
    const videoBuffer = Buffer.concat(chunks);

    // Gera um nome exclusivo para o vídeo.
    const fileName = `video-${Date.now()}.mp4`;

    // Define o caminho completo do arquivo.
    const filePath = path.join(TEMP_FOLDER, fileName);

    // Salva o vídeo na pasta temporária.
    await fs.writeFile(filePath, videoBuffer);

    // Analisa as características do vídeo salvo.
    const metadata = await analyzeVideo(filePath);

    // Retorna o caminho e as informações do vídeo.
    return {
        filePath,
        metadata,
    };
}
