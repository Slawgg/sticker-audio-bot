
// Importa ferramentas criptográficas para preparar o áudio.
import {
    createCipheriv,
    createHash,
    createHmac,
    timingSafeEqual,
} from "node:crypto";

// Importa as funções necessárias do Baileys.
import {
    generateWAMessageFromContent,
    getMediaKeys,
    prepareWAMessageMedia,
    proto,
} from "@whiskeysockets/baileys";

// Identifica o campo que contém a figurinha na mensagem.
const FIELD_STICKER = 26;

// Identifica o campo experimental que contém o áudio.
const FIELD_STICKER_AUDIO = 26;

// Identifica o envelope experimental da mensagem sonora.
const FIELD_SOUND_WRAPPER = 134;

// Identifica a mensagem interna do envelope.
const FIELD_FUTURE_PROOF_MESSAGE = 1;

// Define o tamanho dos blocos usados no streamingSidecar.
const SIDECAR_CHUNK = 64 * 1024;

// Cria uma identificação exclusiva para mensagens com som.
export const SOUND_STICKER_BYTES = Symbol.for(
    "bot-figurinha-som.wrapper"
);

// Converte um número para o formato Varint do Protobuf.
function varint(value) {
    const bytes = [];

    do {
        // Obtém os sete bits menos significativos.
        let byte = value % 128;

        // Remove os bits já processados.
        value = Math.floor(value / 128);

        // Indica que existem mais bytes.
        if (value) byte |= 0x80;

        // Guarda o byte produzido.
        bytes.push(byte);

    } while (value);

    return Buffer.from(bytes);
}

// Monta um campo Protobuf do tipo length-delimited.
function lengthField(field, payload) {
    return Buffer.concat([
        varint(field * 8 + 2),
        varint(payload.length),
        payload,
    ]);
}

// Monta o envelope experimental da figurinha com áudio.
export function buildSoundStickerWrapper(sticker, audio) {
    // Codifica os dados normais da figurinha.
    const stickerBytes = Buffer.concat([
        proto.Message.StickerMessage.encode(sticker).finish(),

        // Anexa a mensagem de áudio no campo experimental.
        lengthField(
            FIELD_STICKER_AUDIO,
            proto.Message.AudioMessage.encode(audio).finish()
        ),
    ]);

    // Coloca a figurinha dentro da mensagem interna.
    const innerMessage = lengthField(
        FIELD_STICKER,
        stickerBytes
    );

    // Cria o envelope externo da mensagem sonora.
    return lengthField(
        FIELD_FUTURE_PROOF_MESSAGE,
        innerMessage
    );
}

// Controla a instalação do codificador experimental.
let encoderInstalled = false;

// Instala a adaptação necessária para codificar a mensagem sonora.
export function installSoundStickerEncoder() {
    // Evita instalar a adaptação mais de uma vez.
    if (encoderInstalled) return;

    // Guarda a implementação original do Baileys.
    const original = proto.Message.encode;

    // Cria o codificador adaptado.
    const patched = function encode(message, writer) {
        // Verifica se a mensagem possui o envelope experimental.
        const wrapper = message?.[SOUND_STICKER_BYTES];

        // Mensagens comuns continuam usando o codificador original.
        if (!wrapper) {
            return original.call(
                proto.Message,
                message,
                writer
            );
        }

        // Retira a figurinha visível para evitar duplicação.
        const { stickerMessage, ...rest } = message;

        // Codifica os demais campos da mensagem.
        const output = original.call(
            proto.Message,
            rest,
            writer
        );

        // Anexa o envelope experimental.
        output.uint32(
            FIELD_SOUND_WRAPPER * 8 + 2
        ).bytes(wrapper);

        return output;
    };

    // Substitui o codificador utilizado pelo Baileys.
    proto.Message.encode = patched;

    // Marca a adaptação como instalada.
    encoderInstalled = true;
}

// Calcula o streamingSidecar necessário para o áudio.
export async function createStreamingSidecar(
    audio,
    mediaKey,
    fileEncSha256
) {
    // Obtém as chaves criptográficas do áudio.
    const { iv, cipherKey, macKey } = await getMediaKeys(
        Buffer.from(mediaKey),
        "audio"
    );

    // Verifica se todas as chaves foram geradas.
    if (!iv || !cipherKey || !macKey) {
        throw new Error(
            "Não foi possível derivar as chaves do áudio."
        );
    }

    // Cria o mecanismo de criptografia AES-256-CBC.
    const cipher = createCipheriv(
        "aes-256-cbc",
        cipherKey,
        iv
    );

    // Reproduz a criptografia utilizada no upload.
    const encrypted = Buffer.concat([
        cipher.update(audio),
        cipher.final(),
    ]);

    // Calcula o MAC do arquivo criptografado.
    const mac = createHmac("sha256", macKey)
        .update(iv)
        .update(encrypted)
        .digest()
        .subarray(0, 10);

    // Calcula o hash final do arquivo.
    const hash = createHash("sha256")
        .update(encrypted)
        .update(mac)
        .digest();

    // Confere se o arquivo corresponde ao upload realizado.
    if (
        hash.length !== fileEncSha256.length ||
        !timingSafeEqual(hash, Buffer.from(fileEncSha256))
    ) {
        throw new Error(
            "O áudio criptografado não corresponde ao upload."
        );
    }

    // Cria a lista de fragmentos do streamingSidecar.
    const parts = [];

    // Percorre o arquivo em blocos de 64 KB.
    for (
        let start = 0;
        start < encrypted.length;
        start += SIDECAR_CHUNK
    ) {
        // Obtém o IV ou os últimos 16 bytes anteriores.
        const previous = start === 0
            ? iv
            : encrypted.subarray(start - 16, start);

        // Obtém o bloco atual.
        const chunk = encrypted.subarray(
            start,
            start + SIDECAR_CHUNK
        );

        // Calcula o HMAC do bloco.
        const signature = createHmac("sha256", macKey)
            .update(previous)
            .update(chunk)
            .digest()
            .subarray(0, 10);

        // Guarda a assinatura calculada.
        parts.push(signature);
    }

    // Reúne todos os fragmentos em um único Buffer.
    return Buffer.concat(parts);
}

// Define as opções utilizadas no upload das mídias.
function getUploadOptions(socket) {
    return {
        upload: socket.waUploadToServer,
        mediaUploadTimeoutMs: 60_000,
    };
}

// Prepara e envia o áudio para o servidor do WhatsApp.
export async function uploadStickerAudio(socket, audio) {
    // Faz o upload do áudio em formato OGG/Opus.
    const result = await prepareWAMessageMedia(
        {
            audio,
            mimetype: "audio/ogg; codecs=opus",
            seconds: 1,
        },
        getUploadOptions(socket)
    );

    // Obtém os dados da mensagem de áudio.
    const audioMessage = result.audioMessage;

    // Confere se o upload retornou as chaves necessárias.
    if (
        !audioMessage?.mediaKey ||
        !audioMessage.fileEncSha256
    ) {
        throw new Error(
            "Falha ao preparar o áudio da figurinha."
        );
    }

    // Calcula o streamingSidecar do áudio enviado.
    audioMessage.streamingSidecar =
        await createStreamingSidecar(
            audio,
            audioMessage.mediaKey,
            audioMessage.fileEncSha256
        );

    return audioMessage;
}

// Envia uma figurinha animada associada a um áudio.
export async function sendSoundSticker(
    socket,
    jid,
    input
) {
    // Confere se o WhatsApp está autenticado.
    if (!socket.user?.id) {
        throw new Error(
            "O WhatsApp ainda não está autenticado."
        );
    }

    // Prepara o WebP e o áudio.
    const [visual, audioMessage] = await Promise.all([
        prepareWAMessageMedia(
            {
                sticker: input.sticker,
                isAnimated: true,
                width: 512,
                height: 512,
            },
            getUploadOptions(socket)
        ),

        // Faz o upload do áudio.
        uploadStickerAudio(socket, input.audio),
    ]);

    // Confere se a figurinha foi preparada.
    if (!visual.stickerMessage) {
        throw new Error(
            "Falha ao preparar a figurinha."
        );
    }

    // Define a duração do áudio em segundos.
    audioMessage.seconds = Math.max(
        1,
        Math.ceil(input.durationMs / 1000)
    );

    // Gera a estrutura normal da mensagem.
    const message = generateWAMessageFromContent(
        jid,
        visual,
        {
            userJid: socket.user.id,
            quoted: input.quoted,
        }
    );

    // Obtém o conteúdo da mensagem gerada.
    const content = message.message;

    // Verifica se a estrutura foi criada corretamente.
    if (!content?.stickerMessage || !message.key.id) {
        throw new Error(
            "Falha ao montar a mensagem da figurinha."
        );
    }

    // Marca a figurinha como animada.
    content.stickerMessage.isAnimated = true;

    // Anexa o envelope especial à mensagem.
    content[SOUND_STICKER_BYTES] =
        buildSoundStickerWrapper(
            content.stickerMessage,
            audioMessage
        );

    // Instala o codificador experimental.
    installSoundStickerEncoder();

    // Envia a figurinha com áudio como uma única mensagem.
    await socket.relayMessage(
        jid,
        content,
        {
            messageId: message.key.id,
        }
    );

    // Retorna o identificador da mensagem enviada.
    return {
        id: message.key.id,
    };
}
