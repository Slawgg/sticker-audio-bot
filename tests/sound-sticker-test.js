
import assert from "node:assert/strict";
import { proto } from "@whiskeysockets/baileys";

import {
    SOUND_STICKER_BYTES,
    buildSoundStickerWrapper,
    installSoundStickerEncoder,
} from "../src/media/sound-sticker.js";

// Cria uma mensagem comum para comparar o codificador.
const normalMessage = {
    conversation: "Teste do Arthur Aura",
};

// Guarda os bytes gerados antes da adaptação.
const originalBytes = proto.Message.encode(normalMessage).finish();

// Instala o codificador experimental.
installSoundStickerEncoder();

// Codifica novamente uma mensagem comum.
const adaptedBytes = proto.Message.encode(normalMessage).finish();

// Confirma que mensagens comuns continuam iguais.
assert.deepEqual(
    adaptedBytes,
    originalBytes,
    "O codificador alterou uma mensagem comum."
);

// Cria uma figurinha fictícia para o teste.
const sticker = {
    mimetype: "image/webp",
    isAnimated: true,
};

// Cria um áudio fictício para o teste.
const audio = {
    mimetype: "audio/ogg; codecs=opus",
    seconds: 1,
    ptt: true,
};

// Monta o envelope experimental.
const wrapper = buildSoundStickerWrapper(sticker, audio);

// Cria uma mensagem marcada como figurinha sonora.
const soundMessage = {
    stickerMessage: sticker,
};

// Adiciona o envelope à mensagem.
soundMessage[SOUND_STICKER_BYTES] = wrapper;

// Codifica a mensagem experimental.
const encodedSoundMessage = proto.Message.encode(
    soundMessage
).finish();

// Verifica a presença do campo experimental 134.
const hasSoundField = encodedSoundMessage.includes(
    Buffer.from([0xb2, 0x08])
);

// Interrompe o teste se o campo não estiver presente.
assert.equal(
    hasSoundField,
    true,
    "O campo experimental 134 não foi encontrado."
);

// Exibe o resultado dos testes.
console.log("Teste de mensagens comuns: OK");
console.log("Teste do envelope de áudio: OK");
console.log("Teste do campo experimental 134: OK");
console.log("\nCodificador experimental validado.");
