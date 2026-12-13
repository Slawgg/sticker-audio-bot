// Importa as configurações gerais do projeto.
import { config } from "./config/env.js";

// Importa o sistema de registros.
import { logger } from "./utils/logger.js";

// Importa a função de verificação das ferramentas de mídia.
import { checkMediaTools } from "./media/ffmpeg.js";

// Define a função principal responsável pela inicialização.
async function startBot() {
    try {
        // Exibe uma mensagem indicando o início da inicialização.
        logger.info(`Inicializando ${config.botName}...`);

        // Verifica se o FFmpeg, FFprobe e os codificadores estão disponíveis.
        checkMediaTools();

        // Informa que a estrutura inicial foi carregada corretamente.
        logger.info("Configurações carregadas com sucesso.");

        // Informa que o ambiente está preparado para as próximas etapas.
        logger.info("Ambiente inicializado. Conexão com WhatsApp ainda não configurada.");
    } catch (error) {
        // Registra o erro ocorrido durante a inicialização.
        logger.error({ error }, "Falha ao inicializar o projeto.");

        // Encerra o processo indicando que houve uma falha.
        process.exitCode = 1;
    }
}

// Executa a função principal do projeto.
startBot();