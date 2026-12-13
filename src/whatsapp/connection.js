
// Importa o cliente principal e os motivos de desconexão do Baileys.
import makeWASocket, {
    DisconnectReason,
    useMultiFileAuthState,
} from "@whiskeysockets/baileys";

// Importa a ferramenta que exibe QR Codes no terminal.
import qrcode from "qrcode-terminal";

// Importa o sistema de recebimento de mensagens.
import { registerMessageEvents } from "./messages.js";

// Importa o processador de mensagens.
import { handleMessage } from "../bot/handler.js";

// Importa as configurações do projeto.
import { config } from "../config/env.js";

// Importa o sistema de registros.
import { logger } from "../utils/logger.js";

// Define a pasta que armazenará os dados de autenticação.
const AUTH_FOLDER = "./auth";

// Guarda a conexão atual do WhatsApp.
let socket = null;

// Controla se uma conexão está sendo iniciada.
let connecting = false;

// Guarda o temporizador de reconexão.
let reconnectTimer = null;

// Exporta a função que inicia a conexão com o WhatsApp.
export async function connectWhatsApp() {
    // Evita iniciar outra conexão enquanto uma já está sendo criada.
    if (connecting) return socket;

    // Ativa o controle de inicialização.
    connecting = true;

    try {
        // Carrega os dados de autenticação salvos ou cria uma nova sessão.
        const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);

        // Cria uma nova conexão com o WhatsApp.
        socket = makeWASocket({
            // Informa os dados de autenticação.
            auth: state,

            // Define a identificação do cliente.
            browser: [config.botName, "Chrome", "1.0.0"],

            // Configura os registros da conexão.
            logger: logger.child({ module: "whatsapp" }),

            // Define o tempo máximo para estabelecer a conexão.
            connectTimeoutMs: 60_000,

            // Define o tempo máximo para aguardar respostas.
            defaultQueryTimeoutMs: 60_000,

            // Evita marcar o bot como online automaticamente.
            markOnlineOnConnect: false,

            // Evita sincronizar todo o histórico de conversas.
            syncFullHistory: false,
        });

        // Salva as credenciais sempre que forem atualizadas.
        socket.ev.on("creds.update", saveCreds);

        // Registra o sistema responsável por receber e processar mensagens.
        registerMessageEvents(socket, (message) => handleMessage(message, socket));

        // Observa as alterações no estado da conexão.
        socket.ev.on("connection.update", (update) => {
            // Obtém as informações da conexão.
            const { connection, lastDisconnect, qr } = update;

            // Verifica se o WhatsApp forneceu um QR Code.
            if (qr) {
                // Informa que é necessário vincular o dispositivo.
                logger.info("Escaneie o QR Code para conectar o Arthur Aura.");

                // Exibe o QR Code no terminal.
                qrcode.generate(qr, { small: true });
            }

            // Verifica se a conexão foi estabelecida.
            if (connection === "open") {
                // Libera o controle de inicialização.
                connecting = false;

                // Informa que o bot está conectado.
                logger.info("Arthur Aura conectado ao WhatsApp.");
            }

            // Verifica se a conexão foi encerrada.
            if (connection === "close") {
                // Obtém o código do motivo da desconexão.
                const statusCode = lastDisconnect?.error?.output?.statusCode;

                // Verifica se é necessário realizar uma nova conexão.
                const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

                // Informa o motivo do encerramento.
                logger.warn({ statusCode }, "Conexão com o WhatsApp encerrada.");

                // Libera o controle de inicialização.
                connecting = false;

                // Descarta a referência da conexão encerrada.
                socket = null;

                // Verifica se a sessão não foi encerrada definitivamente.
                if (shouldReconnect && reconnectTimer === null) {
                    // Agenda uma nova tentativa de conexão.
                    reconnectTimer = setTimeout(() => {
                        // Limpa a referência do temporizador.
                        reconnectTimer = null;

                        // Tenta conectar novamente e registra possíveis erros.
                        connectWhatsApp().catch((error) => {
                            logger.error(
                                { err: error },
                                "Falha ao tentar reconectar ao WhatsApp."
                            );
                        });
                    }, 3000);
                } else if (!shouldReconnect) {
                    // Informa que será necessário autenticar novamente.
                    logger.error("Sessão encerrada. Será necessário escanear um novo QR Code.");
                }
            }
        });

        // Retorna a conexão criada.
        return socket;
    } catch (error) {
        // Libera o controle caso a inicialização apresente uma falha.
        connecting = false;

        // Registra o erro ocorrido.
        logger.error({ err: error }, "Não foi possível iniciar a conexão com o WhatsApp.");

        // Propaga o erro para o arquivo principal.
        throw error;
    }
}
