
import fs from "node:fs/promises";

import { logger } from "../utils/logger.js";
import { config } from "../config/env.js";
import { getMenu, commands } from "./commands.js";
import { downloadQuotedVideo } from "../media/processor.js";
import { prepareMediaAssets } from "../media/ffmpeg.js";
import { sendSoundSticker } from "../media/sound-sticker.js";

// Exporta a função que processa cada mensagem recebida.
export async function handleMessage(message, socket) {
    // Obtém o identificador da conversa.
    const remoteJid = message.key.remoteJid;

    // Obtém o conteúdo da mensagem recebida.
    const messageContent = message.message;

    // Extrai o texto da mensagem.
    const text =
        messageContent.conversation ||
        messageContent.extendedTextMessage?.text ||
        "";

    // Normaliza o comando recebido.
    const command = text.trim().toLowerCase();

    // Ignora mensagens sem texto.
    if (!command) return;

    // Obtém a mensagem citada.
    const contextInfo =
        messageContent.extendedTextMessage?.contextInfo;

    // Obtém o conteúdo da mensagem respondida.
    const quotedMessage = contextInfo?.quotedMessage;

    // Registra o recebimento sem expor o conteúdo.
    logger.info({ remoteJid }, "Mensagem recebida.");

    // Verifica se o usuário solicitou o menu.
    if (command === commands.menu.name) {
        await socket.sendMessage(remoteJid, {
            text: getMenu(),
        });
        return;
    }

    // Verifica se o usuário solicitou ajuda.
    if (command === commands.ajuda.name) {
        await socket.sendMessage(remoteJid, {
            text: `Para criar uma figurinha com áudio:\n\n1. Envie um vídeo.\n2. Responda diretamente ao vídeo.\n3. Digite ${commands.fig.name}.\n4. Aguarde o processamento.\n\nUse !cancelar para cancelar uma operação.`,
        });
        return;
    }

    // Verifica se o usuário solicitou uma figurinha com áudio.
    if (command === commands.fig.name) {

        // Verifica se o comando foi enviado como resposta.
        if (!quotedMessage) {
            await socket.sendMessage(remoteJid, {
                text: "Responda diretamente a um vídeo com !fig.",
            });
            return;
        }

        // Verifica se a mensagem citada contém um vídeo.
        if (!quotedMessage.videoMessage) {
            await socket.sendMessage(remoteJid, {
                text: "A mensagem respondida não contém um vídeo.",
            });
            return;
        }

        try {
            // Informa que o processamento começou.
            await socket.sendMessage(remoteJid, {
                text: "Vídeo identificado! Estou preparando sua figurinha com áudio...",
            });

            // Baixa o vídeo e analisa suas características.
            const { filePath, metadata } =
                await downloadQuotedVideo(message);

            // Verifica se o vídeo possui uma faixa de áudio.
            if (!metadata.hasAudio) {
                throw new Error(
                    "O vídeo não possui uma faixa de áudio."
                );
            }

            // Converte o vídeo para WebP e extrai o áudio.
            const prepared = await prepareMediaAssets(filePath);

            // Verifica se os dois arquivos foram gerados.
            if (!prepared.webpPath || !prepared.audioPath) {
                throw new Error(
                    "Não foi possível preparar o WebP e o áudio."
                );
            }

            // Lê os arquivos preparados.
            const [stickerBuffer, audioBuffer] = await Promise.all([
                fs.readFile(prepared.webpPath),
                fs.readFile(prepared.audioPath),
            ]);

            // Envia a figurinha com áudio pelo Baileys.
            const result = await sendSoundSticker(
                socket,
                remoteJid,
                {
                    sticker: stickerBuffer,
                    audio: audioBuffer,
                    durationMs: metadata.duration * 1000,
                }
            );

            // Registra o identificador da mensagem enviada.
            logger.info(
                {
                    remoteJid,
                    messageId: result.id,
                    duration: metadata.duration,
                    stickerSize: stickerBuffer.length,
                    audioSize: audioBuffer.length,
                },
                "Envio experimental de figurinha com áudio concluído."
            );

        } catch (error) {
            // Registra a falha ocorrida durante o processamento.
            logger.error(
                { err: error },
                "Falha ao criar ou enviar a figurinha com áudio."
            );

            // Informa ao usuário que ocorreu uma falha.
            await socket.sendMessage(remoteJid, {
                text: `Não consegui enviar a figurinha com áudio.\n\nMotivo: ${error.message}`,
            });
        }

        return;
    }

    // Verifica se o usuário solicitou o cancelamento.
    if (command === commands.cancelar.name) {
        await socket.sendMessage(remoteJid, {
            text: "Não há nenhuma operação ativa para cancelar.",
        });
        return;
    }

    // Responde mensagens que não correspondem a comandos.
    await socket.sendMessage(remoteJid, {
        text: `Olá! Eu sou o ${config.botName}. Digite !menu para conhecer meus comandos.`,
    });
}
