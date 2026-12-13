
import { config } from "../config/env.js";

// Define os limites de mídia do bot.
const MAX_VIDEO_MB = 2;
const MAX_VIDEO_SECONDS = 20;

// Define os comandos disponíveis no bot.
export const commands = {
    menu: {
        name: "!menu",
        description: "Exibe os comandos disponíveis.",
    },

    ajuda: {
        name: "!ajuda",
        description: "Mostra instruções de utilização.",
    },

    fig: {
        name: config.botCommand,
        description: "Cria uma figurinha com áudio.",
    },

    cancelar: {
        name: "!cancelar",
        description: "Cancela o processo atual.",
    },
};

// Gera o texto do menu de comandos.
export function getMenu() {
    return [
        `*${config.botName}*`,
        "",
        "*Comandos disponíveis:*",
        "",
        `${commands.menu.name} — ${commands.menu.description}`,
        `${commands.ajuda.name} — ${commands.ajuda.description}`,
        `${commands.fig.name} — ${commands.fig.description}`,
        `${commands.cancelar.name} — ${commands.cancelar.description}`,
        "",
        "*REGRAS DE ENVIO:*",
        `- Vídeos de até ${MAX_VIDEO_SECONDS} segundos.`,
        `- Tamanho máximo de ${MAX_VIDEO_MB} MB.`,
        "- O vídeo precisa ter áudio.",
        "",
        "Ignorar as regras custa aura. 🥀",
    ].join("\n");
}
