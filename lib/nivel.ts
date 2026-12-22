/** Volume de quem está falando agora, de 0 a 1. A pelúcia e as ondas leem daqui a cada quadro. */
let v = 0;
export const nivel = () => v;
export const poeNivel = (n: number) => {
  v = n;
};
