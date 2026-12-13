
// Importa as configurações gerais do projeto.
import { config } from "./config/env.js";

// Importa o sistema de registros.
import { logger } from "./utils/logger.js";

// Importa a verificação das ferramentas de mídia.
import { checkMediaTools } from "./media/ffmpeg.js";

// Importa a função responsável por conectar o WhatsApp.
import { connectWhatsApp } from "./whatsapp/connection.js";

// Define a função principal responsável por iniciar o bot.
async function startBot() {
    try {
        // Registra o início da inicialização.
        logger.info(`${config.botName} está iniciando...`);

        // Verifica se FFmpeg e FFprobe estão disponíveis.
        checkMediaTools();

        // Registra que as configurações foram carregadas.
        logger.info("Configurações carregadas com sucesso.");

        // Inicia a conexão com o WhatsApp.
        await connectWhatsApp();
    } catch (error) {
        // Registra qualquer erro ocorrido durante a inicialização.
        logger.error({ err: error }, "Falha ao iniciar o bot.");

        // Encerra o processo com código de erro.
        process.exitCode = 1;
    }
}

// Executa a função principal do projeto.
startBot();
