
// Importa as configurações gerais do projeto.
import { config } from "../config/env.js";

// Define os comandos disponíveis no bot.
export const commands = {
    // Exibe o menu principal.
    menu: {
        name: "!menu",
        description: "Exibe os comandos disponíveis.",
    },

    // Explica como utilizar o bot.
    ajuda: {
        name: "!ajuda",
        description: "Mostra instruções de utilização.",
    },

    // Inicia o processo de criação da figurinha.
    fig: {
        name: config.botCommand,
        description: "Inicia a criação de uma figurinha com áudio.",
    },

    // Cancela o processo atual.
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
    ].join("\n");
}
