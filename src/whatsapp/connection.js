
import makeWASocket, {
    DisconnectReason,
    useMultiFileAuthState,
} from "@whiskeysockets/baileys";

import qrcode from "qrcode-terminal";
import { registerMessageEvents } from "./messages.js";
import { handleMessage } from "../bot/handler.js";
import { config } from "../config/env.js";
import { logger } from "../utils/logger.js";

const AUTH_FOLDER = "./auth";

let socket = null;
let connecting = false;
let reconnectTimer = null;

// Verifica se a conversa é privada.
function isPrivateChat(remoteJid) {
    return (
        remoteJid?.endsWith("@s.whatsapp.net") ||
        remoteJid?.endsWith("@lid")
    );
}

// Verifica se a conversa é um grupo.
function isGroupChat(remoteJid) {
    return remoteJid?.endsWith("@g.us");
}

// Arquiva uma conversa automaticamente.
async function archiveChat(remoteJid, message = null) {
    if (!remoteJid) return;

    try {
        const options = {
            archive: true,
        };

        if (message) {
            options.lastMessages = [message];
        }

        await socket.chatModify(options, remoteJid);

        logger.info(
            { remoteJid },
            "Conversa arquivada automaticamente."
        );
    } catch (error) {
        logger.warn(
            { err: error, remoteJid },
            "Não foi possível arquivar a conversa."
        );
    }
}

// Inicia a conexão com o WhatsApp.
export async function connectWhatsApp() {
    if (connecting) return socket;

    connecting = true;

    try {
        const { state, saveCreds } =
            await useMultiFileAuthState(AUTH_FOLDER);

        socket = makeWASocket({
            auth: state,
            browser: [config.botName, "Chrome", "1.0.0"],
            logger: logger.child({ module: "whatsapp" }),
            connectTimeoutMs: 60_000,
            defaultQueryTimeoutMs: 60_000,
            markOnlineOnConnect: false,
            syncFullHistory: false,
        });

        socket.ev.on("creds.update", saveCreds);

        // Arquiva grupos e conversas privadas ao receber mensagens.
        registerMessageEvents(socket, async (message) => {
            const remoteJid = message.key?.remoteJid;

            try {
                await handleMessage(message, socket);
            } catch (error) {
                logger.error(
                    { err: error, remoteJid },
                    "Falha ao processar mensagem recebida."
                );
            } finally {
                if (
                    !message.key?.fromMe &&
                    (isPrivateChat(remoteJid) || isGroupChat(remoteJid))
                ) {
                    await archiveChat(remoteJid, message);
                }
            }
        });

        // Arquiva grupos quando forem adicionados ou detectados.
        socket.ev.on("chats.upsert", async (chats) => {
            for (const chat of chats) {
                if (isGroupChat(chat.id)) {
                    await archiveChat(chat.id);
                }
            }
        });

        // Arquiva grupos quando houver atualizações na conversa.
        socket.ev.on("chats.update", async (chats) => {
            for (const chat of chats) {
                if (isGroupChat(chat.id)) {
                    await archiveChat(chat.id);
                }
            }
        });

        // Observa as alterações no estado da conexão.
        socket.ev.on("connection.update", (update) => {
            const { connection, lastDisconnect, qr } = update;

            if (qr) {
                logger.info(
                    "Escaneie o QR Code para conectar o Arthur Aura."
                );

                qrcode.generate(qr, { small: true });
            }

            if (connection === "open") {
                connecting = false;
                logger.info("Arthur Aura conectado ao WhatsApp.");
            }

            if (connection === "close") {
                const statusCode =
                    lastDisconnect?.error?.output?.statusCode;

                const shouldReconnect =
                    statusCode !== DisconnectReason.loggedOut;

                logger.warn(
                    { statusCode },
                    "Conexão com o WhatsApp encerrada."
                );

                connecting = false;
                socket = null;

                if (shouldReconnect && reconnectTimer === null) {
                    reconnectTimer = setTimeout(() => {
                        reconnectTimer = null;

                        connectWhatsApp().catch((error) => {
                            logger.error(
                                { err: error },
                                "Falha ao tentar reconectar ao WhatsApp."
                            );
                        });
                    }, 3000);
                } else if (!shouldReconnect) {
                    logger.error(
                        "Sessão encerrada. Será necessário escanear um novo QR Code."
                    );
                }
            }
        });

        return socket;
    } catch (error) {
        connecting = false;

        logger.error(
            { err: error },
            "Não foi possível iniciar a conexão com o WhatsApp."
        );

        throw error;
    }
}
