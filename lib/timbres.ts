/* As vozes da conversa ao vivo: todas brasileiras, da biblioteca do Google. O nome de fora é o que a pessoa entende. */
export const TIMBRES: { grupo: string; vozes: [string, string, string][] }[] = [
  { grupo: 'Masculinas', vozes: [['pt-br-advisor-10', 'Tomás', 'Advogado, acolhedor'], ['pt-br-assistant-11', 'Caio', 'Grave, aveludada'], ['pt-br-advisor-11', 'Beto', 'Descontraído'], ['pt-br-tutor-6', 'Davi', 'Caloroso'], ['pt-br-podcaster-7', 'Otávio', 'Seguro, sereno'], ['pt-br-advisor-4', 'Heitor', 'De colega'], ['pt-br-storyteller-6', 'Nico', 'Jovem, tranquilo'], ['pt-br-podcaster-3', 'Augusto', 'Maduro, marcante']] },
  { grupo: 'Femininas', vozes: [['pt-br-advisor-1', 'Helena', 'Advogada, calorosa'], ['pt-br-assistant-5', 'Lia', 'Amigável'], ['pt-br-tutor-4', 'Clara', 'Calma, professora'], ['pt-br-podcaster-6', 'Renata', 'Profissional'], ['pt-br-advisor-12', 'Marina', 'Advogada, jovem'], ['pt-br-podcaster-4', 'Bia', 'Empática'], ['pt-br-assistant-6', 'Sofia', 'Doce'], ['pt-br-advisor-3', 'Regina', 'Firme']] },
];
export const TIMBRE_PADRAO = 'pt-br-assistant-5';
/** A voz escolhida: vale a que ficou salva no painel (computador e celular iguais); sem ela, a deste navegador. */
export const timbre = (salvo?: string) => { try { return salvo || localStorage.getItem('np-timbre') || TIMBRE_PADRAO; } catch { return salvo || TIMBRE_PADRAO; } };
