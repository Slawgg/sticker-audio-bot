
import fs from "node:fs/promises";

import { logger } from "../utils/logger.js";
import { config } from "../config/env.js";
import { getMenu, commands } from "./commands.js";
import { downloadQuotedVideo } from "../media/processor.js";
import { prepareMediaAssets } from "../media/ffmpeg.js";
import { sendSoundSticker } from "../media/sound-sticker.js";

// Define os limites reais de envio.
const MAX_VIDEO_SECONDS = 20;
const MAX_VIDEO_BYTES = 2_000_000;

// Armazena o histórico de frases de cada usuário.
const lastMessages = new Map();

// Repertório de mensagens do Arthur Aura.
const responses = {
    videoReceived: [
        "🗿 VÍDEO RECEBIDO!\n\nAgora responda diretamente a ele com !fig.\n\n⚠️ LIMITE: 20 SEGUNDOS E 2 MB. Não estrague tudo agora.",
        "🥶 Finalmente alguém enviou um vídeo.\n\nResponda a ele com !fig e aguarde.\n\nLembre-se: até 20 segundos e 2 MB.",
        "📥 MATERIAL RECEBIDO!\n\nAgora faça o básico: responda ao vídeo com !fig.\n\nAté 20 segundos e 2 MB. Não precisa de tutorial em vídeo para isso. 💀",
        "🔥 O VÍDEO CHEGOU!\n\nResponda diretamente a ele com !fig.\n\nMáximo de 20 segundos e 2 MB. É literalmente só isso, campeão.",
        "🗿 Certo, temos um vídeo.\n\nAgora responda a ele com !fig.\n\nNão ultrapasse 20 segundos nem 2 MB.",
        "💀 Até que enfim uma pessoa que sabe enviar um vídeo.\n\nAgora responda com !fig e aguarde.\n\nSó não ultrapasse 20 segundos e 2 MB.",
        "⚡ VÍDEO NA ÁREA!\n\nResponda a essa mensagem com !fig.\n\nAté 20 segundos e 2 MB. Sua figurinha está a um comando de distância."
    ],

    longVideo: [
        "💀 EU FALEI ATÉ 20 SEGUNDOS!\n\nEsse vídeo passou do limite. O máximo é 20 segundos e 2 MB.\n\n🥀 -9999 AURA.",
        "IRMÃO, SABE LER NÃO? 💀\n\nO limite é 20 segundos e 2 MB, não um documentário da Netflix.\n\n🥶 Volta com um vídeo menor.",
        "🚨 VÍDEO GRANDE DETECTADO!\n\n20 SEGUNDOS E 2 MB, CAMPEÃO. Não é difícil.\n\n🥀 Sua aura foi de arrasta.",
        "KKKKKKKK QUER MANDAR UM FILME?\n\nAqui é até 20 segundos e 2 MB. Corta esse vídeo antes de tentar de novo.\n\n💀 -9999 AURA.",
        "📉 SUA INTERPRETAÇÃO DE TEXTO ESTÁ EM QUEDA.\n\nO limite é 20 segundos e 2 MB. Leia novamente, agora com atenção.\n\n🥀 AURA DECEPCIONANTE.",
        "🗿 VINTE SEGUNDOS E 2 MB!\n\nEsse vídeo está maior que sua capacidade de seguir instruções.\n\n💀 -9999 AURA.",
        "🚫 RECUSADO!\n\nO vídeo ultrapassa os limites de 20 segundos ou 2 MB.\n\nCorta esse negócio. Não sou o editor da sua vida.\n\n🥀 AURA PERDIDA."
    ],

    largeVideo: [
        "💀 CALMA, CAMPEÃO! ESSE ARQUIVO TÁ GORDO.\n\nO limite do vídeo original é 2 MB.\n\nReduza o tamanho e tente novamente. 🥀",
        "🚨 2 MB, NÃO 200 MB!\n\nSeu vídeo ultrapassou o tamanho permitido.\n\nComprime essa bomba antes de voltar. 💀",
        "📉 O ARQUIVO PASSOU DO LIMITE!\n\nSão no máximo 2 MB e 20 segundos.\n\nSua aura não paga armazenamento ilimitado.",
        "🗿 ESSE VÍDEO VEIO COM UMA MALA DE VIAGEM?\n\nO limite é 2 MB.\n\nReduza o tamanho e tente outra vez.",
        "💀 REPROVADO NA BALANÇA!\n\nO vídeo precisa ter no máximo 2 MB e 20 segundos.\n\n-9999 AURA.",
        "🥀 O ARQUIVO TÁ MAIS PESADO QUE A RESPONSABILIDADE DE SEGUIR INSTRUÇÕES.\n\nMáximo de 2 MB. Comprime o vídeo.",
        "🚫 NÃO PASSOU NA FISCALIZAÇÃO!\n\nO vídeo ultrapassou 2 MB.\n\nDiminua o arquivo e tente novamente, guerreiro."
    ],

    noQuote: [
        "🤡 TÁ MANDANDO COMANDO PRO ALÉM?\n\nResponda diretamente a um vídeo com !fig.\n\nNão vou adivinhar o que você quer. 🥀 -9999 AURA.",
        "💀 CADÊ O VÍDEO, GÊNIO?\n\nPrimeiro envie um vídeo. Depois responda a ele com !fig.\n\nSua aura não aguenta tanta confusão.",
        "IRMÃO, O COMANDO NÃO FAZ MILAGRE.\n\nResponda a um vídeo com !fig. Simples assim.\n\n🥀 AURA INEXISTENTE.",
        "🗿 Você digitou !fig esperando o quê? Uma revelação divina?\n\nResponda a um vídeo com esse comando.",
        "📉 FALTOU A PARTE MAIS IMPORTANTE!\n\nVocê precisa responder diretamente ao vídeo com !fig.\n\nNão é adivinhação, campeão.",
        "💀 O COMANDO FOI, MAS O VÍDEO FICOU EM CASA?\n\nResponda a uma mensagem de vídeo com !fig.",
        "🤡 Quer uma figurinha imaginária?\n\nPorque você não respondeu a nenhum vídeo.\n\nTenta de novo, agora usando a cabeça."
    ],

    notVideo: [
        "💀 ISSO AÍ NÃO É VÍDEO, GÊNIO.\n\nResponda a uma mensagem que contenha um vídeo.\n\n🥀 Aura em queda livre.",
        "KKKKKKKK VOCÊ RESPONDEU A QUÊ?\n\nEu preciso de um vídeo, não de uma mensagem aleatória.\n\n-9999 AURA.",
        "🤡 LEU O NOME DO BOT E IGNOROU O RESTO?\n\nResponda a um vídeo com !fig.",
        "🗿 Isso não é um vídeo.\n\nTenta novamente quando encontrar um de verdade.",
        "🚨 ERRO DE INTERPRETAÇÃO!\n\nVocê precisa responder a um vídeo, não a qualquer mensagem.\n\n🥀 Aura comprometida.",
        "💀 EU FAÇO FIGURINHA DE VÍDEO, NÃO DE PENSAMENTO.\n\nResponda a um vídeo com !fig.",
        "📉 Escolheu a mensagem errada, guerreiro.\n\nVolta lá e responde diretamente ao vídeo.\n\nA aura não perdoa."
    ],

    photo: [
        "📸 IRMÃO, ISSO É UMA FOTO!\n\nTU QUER QUE EU FAÇA O QUÊ? VIRE UM ESTÚDIO DE FOTOGRAFIA?\n\n💀 -9999 AURA.",
        "KKKKKKKK MANDOU UMA FOTO E ESPEROU UMA FIGURINHA COM ÁUDIO?\n\nEU NÃO SOU O PHOTOSHOP, CAMPEÃO. 🗿",
        "🚨 ISSO AQUI NÃO É VÍDEO!\n\nFoto não tem movimento nem áudio, gênio. Manda um vídeo de até 20 segundos e 2 MB.",
        "🤡 TU TÁ TENTANDO TRANSFORMAR UMA FOTO EM FIGURINHA COM ÁUDIO?\n\nA criatividade tá alta, mas a interpretação tá baixa. 🥀",
        "📉 -10000 AURA!\n\nEU PEDI UM VÍDEO, NÃO UMA FOTO DO TEU ÁLBUM DE FAMÍLIA.",
        "💀 A FOTO NÃO VAI COMEÇAR A SE MEXER SÓ PORQUE VOCÊ DIGITOU !fig.\n\nManda um vídeo de até 20 segundos e 2 MB, guerreiro.",
        "🗿 CALMA, FOTÓGRAFO!\n\nAqui é figurinha com áudio. Envie um vídeo de até 20 segundos e 2 MB e responda com !fig."
    ],

    quotedLongVideo: [
        "💀 EU VOU TER QUE DESENHAR?\n\nO LIMITE É 20 SEGUNDOS E 2 MB!\n\n🥀 -9999 AURA. Volta com um vídeo menor.",
        "🚨 REPROVADO!\n\nEsse vídeo ultrapassa os limites de 20 segundos ou 2 MB.\n\nCorta essa bomba e tenta de novo.",
        "KKKKKKKK O VÍDEO É MAIOR QUE SUA CAPACIDADE DE LEITURA.\n\nAté 20 segundos e 2 MB. 🥀",
        "📉 Mais de 20 segundos ou 2 MB?\n\nVocê recebeu as instruções e escolheu ignorar.\n\nSua aura foi confiscada.",
        "🗿 O VÍDEO NÃO PASSOU NA FISCALIZAÇÃO.\n\nMáximo de 20 segundos e 2 MB. Sem choro.",
        "💀 Tentou passar um vídeo gigante e achou que eu não perceberia?\n\nCorta para até 20 segundos e 2 MB, campeão.",
        "🥀 -9999 AURA.\n\nEsse vídeo ultrapassou um dos limites. O problema não é meu, é sua falta de leitura."
    ],

    downloadLongVideo: [
        "💀 PEGUEI VOCÊ NO PULO!\n\nEsse vídeo ultrapassou o limite de 20 segundos. Corta essa bomba.\n\n🥀 -9999 AURA.",
        "🚨 O VÍDEO PASSOU DO LIMITE!\n\nAté 20 segundos e 2 MB, campeão. Não adianta tentar enganar o sistema.",
        "KKKKKKKK O SISTEMA TE PEGOU.\n\nEsse vídeo tem mais de 20 segundos. Volta com outro.",
        "🗿 A FISCALIZAÇÃO NÃO FALHA.\n\nO vídeo ultrapassou o limite de 20 segundos.\n\n🥀 AURA CONFISCADA.",
        "💀 Achou que ia passar despercebido?\n\nO arquivo ultrapassou o limite de duração. Envie um vídeo menor.",
        "📉 O VÍDEO FOI REPROVADO NA INSPEÇÃO.\n\n20 segundos é o limite. Não transforme isso numa série.",
        "🚫 PROCESSAMENTO RECUSADO!\n\nO vídeo ultrapassou a duração permitida.\n\nVolte com até 20 segundos e 2 MB e talvez recupere sua aura."
    ],

    noAudio: [
        "🔇 CADÊ O ÁUDIO, GUERREIRO?\n\nVídeo sem áudio não vira figurinha com áudio.\n\n🥀 Aura em estado crítico.",
        "💀 O VÍDEO TÁ MUDO!\n\nColoca áudio nesse negócio antes de tentar de novo.",
        "🔇 Nem o vídeo quis falar com a gente.\n\nEnvie um vídeo que tenha áudio. -500 AURA.",
        "🤐 SILÊNCIO ABSOLUTO.\n\nO vídeo precisa ter uma faixa de áudio. Não sou mágico.",
        "🗿 Você mandou um vídeo ou uma apresentação de slides silenciosa?\n\nPreciso de áudio, campeão.",
        "🥀 A FIGURINHA NÃO TEM COMO INVENTAR UM ÁUDIO.\n\nEscolha um vídeo que realmente tenha som.",
        "🔇 ÁUDIO NÃO ENCONTRADO!\n\nO vídeo está mais silencioso que sua vida social.\n\nEnvie outro com áudio. 💀"
    ],

    success: [
        "🥶 FIGURINHA ENTREGUE!\n\n+1000 AURA. ✨",
        "🗿 SERVIÇO CONCLUÍDO.\n\n+1000 AURA. O homem é uma máquina.",
        "🔥 FIGURINHA NA ÁREA!\n\nAura restaurada com sucesso. +1000.",
        "✨ ENTREGUE COM SUCESSO!\n\nSeu estoque de aura acaba de aumentar.",
        "🥶 O RESULTADO FALA POR SI.\n\n+1000 AURA. Não precisa agradecer.",
        "💎 FIGURINHA CRIADA!\n\n+1000 AURA. Você finalmente fez alguma coisa certa.",
        "👑 MISSÃO CONCLUÍDA!\n\nA figurinha chegou. Aura de protagonista desbloqueada."
    ],

    cancel: [
        "💀 CANCELAR O QUÊ, CAMPEÃO?\n\nNão existe nenhuma operação ativa.\n\n🥀 -500 AURA por tentar cancelar o nada.",
        "🗿 Não há nada acontecendo para cancelar.\n\nVocê está lutando contra o vazio.",
        "🤡 Quer cancelar o quê? Sua própria aura?\n\nNenhuma operação está ativa.",
        "📉 OPERAÇÃO INEXISTENTE.\n\nAté seu cancelamento falhou.",
        "💀 Calma, apressado. Não existe nenhuma operação em andamento.",
        "🥀 Você tentou cancelar uma operação que nem começou.\n\nA matemática não está do seu lado.",
        "🗿 Nada para cancelar.\n\nVai beber uma água e tenta novamente."
    ],

    processing: [
        "🗿 CALMA, EMOCIONADO.\n\nEstou preparando sua figurinha...",
        "🥶 Processando...\n\nNão encosta em nada, deixa o profissional trabalhar.",
        "⚙️ A MÁQUINA ESTÁ TRABALHANDO.\n\nSegura a ansiedade, guerreiro.",
        "💀 Aguenta aí.\n\nAté sua figurinha precisa de um tempo para recuperar a aura.",
        "🔥 Trabalhando na sua figurinha.\n\nNão precisa mandar !fig cinco vezes.",
        "🗿 Um pouco de paciência.\n\nNem tudo acontece na velocidade da sua ansiedade.",
        "⚡ PROCESSANDO!\n\nSe ficar olhando, não vai ficar pronto mais rápido, campeão."
    ],

    generalError: [
        "💀 DEU RUIM!\n\nNão consegui criar sua figurinha. Tenta novamente.",
        "🥀 A MÁQUINA FALHOU.\n\nNão foi possível concluir a figurinha. Tente novamente.",
        "🚨 ERRO NO PROCESSAMENTO!\n\nDessa vez não deu certo. Tente outro vídeo.",
        "🗿 Até eu tenho meus dias ruins.\n\nNão consegui criar sua figurinha. Tente novamente.",
        "💀 O SISTEMA TROPEÇOU.\n\nSua figurinha não foi concluída. Tente mais uma vez.",
        "📉 Falha na missão.\n\nNão consegui processar esse vídeo. Sua aura está em análise.",
        "⚙️ Algo deu errado durante a criação.\n\nTente novamente com outro vídeo."
    ]
};

// Converte o tamanho informado pelo WhatsApp em número.
function getFileSize(fileLength) {
    if (fileLength === undefined || fileLength === null) {
        return 0;
    }

    const size = Number(
        typeof fileLength === "object" && fileLength.toString
            ? fileLength.toString()
            : fileLength
    );

    return Number.isFinite(size) && size > 0 ? size : 0;
}

// Verifica se o vídeo ultrapassa o limite de tamanho.
function isVideoTooLarge(videoMessage) {
    return getFileSize(videoMessage?.fileLength) > MAX_VIDEO_BYTES;
}

// Seleciona uma frase aleatória sem repetir a última para o mesmo usuário.
function getRandomMessage(remoteJid, category) {
    const messages = responses[category];

    if (!messages || messages.length === 0) {
        return "💀 Algo deu errado.";
    }

    const userHistory = lastMessages.get(remoteJid) || new Map();
    const lastIndex = userHistory.get(category);

    let randomIndex;

    if (messages.length === 1) {
        randomIndex = 0;
    } else {
        do {
            randomIndex = Math.floor(Math.random() * messages.length);
        } while (randomIndex === lastIndex);
    }

    userHistory.set(category, randomIndex);
    lastMessages.set(remoteJid, userHistory);

    return messages[randomIndex];
}

// Exporta a função que processa cada mensagem recebida.
export async function handleMessage(message, socket) {
    // Ignora mensagens enviadas pelo próprio bot.
    if (message.key.fromMe) return;

    // Obtém o identificador da conversa.
    const remoteJid = message.key.remoteJid;

    // Permite o funcionamento somente em grupos.
    // Todas as mensagens privadas são ignoradas.
    if (!remoteJid?.endsWith("@g.us")) {
        return;
    }

    // Obtém o conteúdo da mensagem recebida.
    const messageContent = message.message || {};

    // Extrai o texto da mensagem.
    const text =
        messageContent.conversation ||
        messageContent.extendedTextMessage?.text ||
        "";

    // Normaliza o comando recebido.
    const command = text.trim().toLowerCase();

    // Obtém as informações da mensagem citada.
    const contextInfo =
        messageContent.extendedTextMessage?.contextInfo;

    // Obtém o conteúdo da mensagem respondida.
    const quotedMessage = contextInfo?.quotedMessage;

    // Registra o recebimento sem expor o conteúdo.
    logger.info({ remoteJid }, "Mensagem recebida em grupo.");

    // Verifica se o usuário enviou um vídeo diretamente.
    if (messageContent.videoMessage) {
        const video = messageContent.videoMessage;
        const duration = Number(video.seconds) || 0;

        if (isVideoTooLarge(video)) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "largeVideo"),
            });
            return;
        }

        if (duration > MAX_VIDEO_SECONDS) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "longVideo"),
            });
            return;
        }

        await socket.sendMessage(remoteJid, {
            text: getRandomMessage(remoteJid, "videoReceived"),
        });
        return;
    }

    // Ignora mensagens que não sejam comandos.
    if (!command) return;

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
            text:
                "🗿 MANUAL PARA NÃO PASSAR VERGONHA:\n\n" +
                "1. Envie um vídeo de até 20 segundos.\n" +
                "2. O arquivo deve ter no máximo 2 MB.\n" +
                "3. Responda diretamente ao vídeo.\n" +
                "4. Digite !fig.\n" +
                "5. Aguarde a figurinha aparecer.\n\n" +
                "⚠️ REGRAS:\n" +
                "- Máximo de 20 segundos.\n" +
                "- Tamanho máximo de 2 MB (2.000.000 bytes).\n" +
                "- O vídeo precisa ter áudio.\n\n" +
                "É ISSO. Não tem como desenhar mais simples. 💀"
        });
        return;
    }

    // Verifica se o usuário solicitou uma figurinha com áudio.
    if (command === commands.fig.name) {
        if (!quotedMessage) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "noQuote"),
            });
            return;
        }

        // Identifica quando a mensagem citada é uma foto.
        if (quotedMessage.imageMessage) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "photo"),
            });
            return;
        }

        if (!quotedMessage.videoMessage) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "notVideo"),
            });
            return;
        }

        const quotedVideo = quotedMessage.videoMessage;
        const quotedDuration = Number(quotedVideo.seconds) || 0;

        // Verifica o tamanho informado pelo WhatsApp antes do download.
        if (isVideoTooLarge(quotedVideo)) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "largeVideo"),
            });
            return;
        }

        if (quotedDuration > MAX_VIDEO_SECONDS) {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "quotedLongVideo"),
            });
            return;
        }

        let filePath;

        try {
            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "processing"),
            });

            const downloaded = await downloadQuotedVideo(message);
            filePath = downloaded.filePath;

            // Confere o tamanho real do arquivo baixado.
            const fileStats = await fs.stat(filePath);

            if (fileStats.size > MAX_VIDEO_BYTES) {
                await socket.sendMessage(remoteJid, {
                    text: getRandomMessage(remoteJid, "largeVideo"),
                });
                return;
            }

            const metadata = downloaded.metadata;

            if (metadata.duration > MAX_VIDEO_SECONDS) {
                await socket.sendMessage(remoteJid, {
                    text: getRandomMessage(remoteJid, "downloadLongVideo"),
                });
                return;
            }

            if (!metadata.hasAudio) {
                throw new Error(
                    "O vídeo não possui uma faixa de áudio."
                );
            }

            const prepared = await prepareMediaAssets(filePath);

            if (!prepared.webpPath || !prepared.audioPath) {
                throw new Error(
                    "Não foi possível preparar o WebP e o áudio."
                );
            }

            const [stickerBuffer, audioBuffer] = await Promise.all([
                fs.readFile(prepared.webpPath),
                fs.readFile(prepared.audioPath),
            ]);

            const result = await sendSoundSticker(
                socket,
                remoteJid,
                {
                    sticker: stickerBuffer,
                    audio: audioBuffer,
                    durationMs: metadata.duration * 1000,
                }
            );

            logger.info(
                {
                    remoteJid,
                    messageId: result.id,
                    duration: metadata.duration,
                    originalSize: fileStats.size,
                    stickerSize: stickerBuffer.length,
                    audioSize: audioBuffer.length,
                },
                "Envio experimental de figurinha com áudio concluído."
            );

            await socket.sendMessage(remoteJid, {
                text: getRandomMessage(remoteJid, "success"),
            });

        } catch (error) {
            logger.error(
                { err: error },
                "Falha ao criar ou enviar a figurinha com áudio."
            );

            const isNoAudio = error.message.includes(
                "não possui uma faixa de áudio"
            );

            await socket.sendMessage(remoteJid, {
                text: isNoAudio
                    ? getRandomMessage(remoteJid, "noAudio")
                    : `${getRandomMessage(remoteJid, "generalError")}\n\nMotivo: ${error.message}`,
            });

        } finally {
            if (filePath) {
                await fs.unlink(filePath).catch(() => {});
            }
        }

        return;
    }

    // Verifica se o usuário solicitou o cancelamento.
    if (command === commands.cancelar.name) {
        await socket.sendMessage(remoteJid, {
            text: getRandomMessage(remoteJid, "cancel"),
        });
        return;
    }

    // Ignora qualquer outra mensagem que não seja um comando reconhecido.
    return;
}
