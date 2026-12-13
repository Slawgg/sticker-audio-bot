// Importa a biblioteca Pino para criar o sistema de registros.
import pino from "pino";

// Importa as configurações do projeto.
import { config } from "../config/env.js";

// Cria e exporta o registrador principal do projeto.
export const logger = pino({
    // Define o nível mínimo de mensagens que serão registradas.
    level: config.logLevel,

    // Define o formato de data utilizado nos registros.
    timestamp: pino.stdTimeFunctions.isoTime,

    // Define os dados que devem ser ocultados dos registros.
    redact: {
        // Impede que informações de autenticação sejam exibidas.
        paths: [
            "password",
            "token",
            "credentials",
            "auth",
        ],

        // Substitui os valores protegidos por uma indicação de ocultação.
        censor: "[OCULTO]",
    },
});