/** As vozes do Fish Audio no painel: as prontas (feitas por computador, de uso livre) e as que o dono guardar da conta dele. */
export interface VozFish { id: string; nome: string; jeito: string }
export const VOZES_FISH: { grupo: string; vozes: VozFish[] }[] = [
  { grupo: "Para conversar", vozes: [
    { id: "0ffee1af32254090b3630823baade12b", nome: "Rafael", jeito: "Claro e seguro" },
    { id: "98829894c10249a3bc3918f20d718858", nome: "André", jeito: "Papo de café, quarentão" },
    { id: "b3a986e628a2415796b56c34479f3bc5", nome: "Samuel", jeito: "Calmo, do Recife" },
    { id: "70d10a6856b241ca81e5abe3bc0ec3e8", nome: "Tomás", jeito: "Jovem, direto" },
    { id: "add7bcb8d3c8423bbfa152ca232aad6e", nome: "Ricardo", jeito: "Professor de história" },
    { id: "0e26d2df0d0848e3b34099bfb55fd6ea", nome: "Beatriz", jeito: "Clara e segura" },
    { id: "b3c060cc41544a7da94a2c487647c902", nome: "Letícia", jeito: "Macia, de BH" },
    { id: "1fc4379203314257aaedbb7c6ab565bb", nome: "Juliana", jeito: "Paciente, professora" },
  ] },
  { grupo: "Personagens", vozes: [
    { id: "40ea2b9a2b2845adbae5849b1b84df1a", nome: "Narrador", jeito: "Grave, de documentário" },
    { id: "35f236cfb5b04bd4b0903911bec3091c", nome: "Seu Antônio", jeito: "Vovô de 80 anos, rouco" },
    { id: "e2ce3f5314a545d69e5634addc8f8782", nome: "Dona Amata", jeito: "Vovó carinhosa" },
    { id: "6ca84930d1284142bb84d294fd5c5791", nome: "Guido", jeito: "Vilão frio e debochado" },
    { id: "678c20ec128646a0b1d398988f63d13e", nome: "Bernardo", jeito: "Chefão sarcástico" },
    { id: "0e92ceddc9cf442083faec2b1886006f", nome: "Paolo", jeito: "Pavio curto" },
    { id: "4a4e2510451f497da0a41d1abf125384", nome: "Robô", jeito: "Metálico e grave" },
    { id: "58ed7e3922784398974f0fab2042a001", nome: "Madrugada", jeito: "Locutor de rádio, rouco" },
    { id: "1c122e97870b4e60b63f2c3f68c11bd6", nome: "Vendedor", jeito: "Animado, de vídeo curto" },
    { id: "3903e0ee55bc4d9784e02f26f14feb0b", nome: "Criatura", jeito: "Áspera e sussurrada" },
  ] },
];
/** O ID do Fish tem 32 letras e números; aceita também o link da voz. */
export const idFish = (s: string) => s.trim().toLowerCase().match(/(?:^|[^a-f0-9])([a-f0-9]{32})(?![a-f0-9])/)?.[1] ?? "";
export const ehFish = (v: string) => v.startsWith("fish:");
