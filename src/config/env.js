// Importa e carrega automaticamente as variáveis do arquivo .env.
import "dotenv/config";

// Converte uma variável de ambiente em número inteiro.
// Caso o valor não seja um número válido, utiliza o valor padrão.
function getNumber(name, defaultValue) {
    // Lê o valor da variável de ambiente e tenta convertê-lo em número.
    const value = Number.parseInt(process.env[name], 10);

    // Verifica se o valor é válido e maior que zero.
    if (!Number.isInteger(value) || value <= 0) {
        // Retorna o valor padrão quando a configuração é inválida.
        return defaultValue;
    }

    // Retorna o número convertido.
    return value;
}

// Converte uma variável de ambiente em verdadeiro ou falso.
function getBoolean(name, defaultValue) {
    // Lê o valor da variável e converte para letras minúsculas.
    const value = process.env[name]?.toLowerCase();

    // Retorna o valor padrão quando a variável não foi definida.
    if (value === undefined) {
        return defaultValue;
    }

    // Retorna verdadeiro apenas quando o conteúdo é "true".
    return value === "true";
}

// Organiza todas as configurações utilizadas pelo projeto.
export const config = Object.freeze({
    // Define o nome do bot.
    botName: process.env.BOT_NAME || "Arthur Aura",

    // Define o comando principal do bot.
    botCommand: process.env.BOT_COMMAND || "!fig",

    // Define a duração máxima dos vídeos em segundos.
    maxVideoSeconds: getNumber("MAX_VIDEO_SECONDS", 60),

    // Define quantos trabalhos podem ser processados ao mesmo tempo.
    maxParallelJobs: getNumber("MAX_PARALLEL_JOBS", 1),

    // Define o nível de detalhamento dos registros.
    logLevel: process.env.LOG_LEVEL || "info",

    // Define se o bot pode responder em conversas privadas.
    allowPrivate: getBoolean("ALLOW_PRIVATE", true),

    // Define se o bot pode responder em grupos.
    allowGroups: getBoolean("ALLOW_GROUPS", true),
});