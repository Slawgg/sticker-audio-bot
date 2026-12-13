
// Exporta a função responsável por registrar os eventos de mensagens.
export function registerMessageEvents(socket, onMessage) {
    // Escuta os eventos de recebimento de mensagens do WhatsApp.
    socket.ev.on("messages.upsert", async ({ messages, type }) => {
        // Ignora mensagens que não sejam novas.
        if (type !== "notify") return;

        // Percorre todas as mensagens recebidas.
        for (const message of messages) {
            // Ignora mensagens sem conteúdo.
            if (!message.message) continue;

            // Ignora mensagens enviadas pelo próprio bot.
            if (message.key.fromMe) continue;

            // Encaminha a mensagem recebida para o processador.
            await onMessage(message);
        }
    });
}
