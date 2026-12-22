/** Corta a fala em frases conforme o texto chega, para cada uma virar áudio sem esperar a resposta inteira. */
export function proximaFrase(resto: string, primeira: boolean, fim: boolean): string {
  const fecha = /[.!?…]+["”')\]]*(?=\s)|[!?…]+["”')\]]*$/g;
  for (let m = fecha.exec(resto); m; m = fecha.exec(resto)) {
    const ate = m.index + m[0].length;
    if (/(?:^|\s)(?:Dra?|Sra?|Exma?|Av|R|S|N|nº|etc)\.$/i.test(resto.slice(0, ate))) continue;
    if (resto.slice(0, ate).trim().length >= 6 || fim) return resto.slice(0, ate);
  }
  /* A primeira frase sai logo na vírgula: ela começa a falar mais cedo. */
  if (primeira) {
    const v = resto.slice(18).search(/[,;:]\s/);
    if (v >= 0) return resto.slice(0, 18 + v + 1);
  }
  if (resto.length > 170) {
    const c = Math.max(resto.lastIndexOf(", ", 170), resto.lastIndexOf("; ", 170));
    const e = c > 60 ? c + 1 : resto.lastIndexOf(" ", 170);
    if (e > 0) return resto.slice(0, e);
  }
  return fim ? resto : "";
}
