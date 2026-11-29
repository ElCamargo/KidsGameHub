/**
 * KidsGameHub — levar o progresso para outro aparelho
 * ElCamargo Soluções em TI LTDA
 *
 * O Clarim não tem conta, não tem servidor e não quer ter. Mas o celular
 * quebra, a família troca de aparelho, e dois anos de fases vencidas não
 * podem morrer com o telefone.
 *
 * A solução é a mais velha que existe: um ARQUIVO. O responsável salva uma
 * cópia, manda para si mesmo como mandaria uma foto, e abre no aparelho novo.
 * Nada sobe para lugar nenhum, e funciona em modo avião.
 *
 * O QUE VAI DENTRO: a ficha (nome, avatar, idade, leitura) e o save inteiro —
 * inclusive o caderno da criança. É por isso que a tela avisa: o arquivo tem
 * as palavras dela, e se guarda como se guardaria um caderno de verdade.
 *
 * O QUE NÃO VAI: a senha do responsável. Um arquivo que carrega a tranca é
 * um arquivo que abre a tranca.
 *
 * LER ARQUIVO É FRONTEIRA DE CONFIANÇA. O que chega aqui pode ser qualquer
 * coisa — arquivo trocado, editado à mão, corrompido pelo aplicativo de
 * mensagens. Por isso nada é aproveitado sem passar por `lerCopia`, que
 * confere campo por campo e devolve só o que reconhece.
 */

export const VERSAO = 1;

/* O selo que diz "este arquivo é nosso". Arquivo novo sai com o selo de hoje. */
export const MARCA = "clarim:copia";

/* Mas LER aceita os selos antigos, e isso não é gentileza: é obrigação. Uma
   cópia salva na época em que o app se chamava Lumus está no celular de
   alguém agora, esperando o dia em que o aparelho quebrar. Se `lerCopia`
   recusasse aquele arquivo, o app teria destruído o próprio seguro — e o
   dono só descobriria no pior momento possível.
   Acrescentar nome novo aqui é acrescentar; nunca substituir. */
export const MARCAS_ACEITAS = [MARCA, "lumus:copia", "mundi:copia"];

/* 8 MB: um save com galeria cheia não passa de algumas centenas de KB. Acima
   disso é outra coisa, e nem tentamos ler. */
export const TAMANHO_MAX = 8 * 1024 * 1024;

const texto = (v, max = 60) => typeof v === "string" ? v.slice(0, max) : "";
const objeto = v => (v && typeof v === "object" && !Array.isArray(v)) ? v : {};

/* Monta o conteúdo do arquivo. */
export function montarCopia(perfil, save) {
  const { pin, ...fichaSemSenha } = objeto(perfil);   // a tranca não viaja
  return {
    marca: MARCA,
    v: VERSAO,
    app: "Clarim — Kids Game Hub",
    criado: new Date().toISOString(),
    perfil: fichaSemSenha,
    save: objeto(save),
  };
}

/* Nome de arquivo que o adulto reconhece na lista de downloads. */
export function nomeDoArquivo(nome, quando = new Date()) {
  const limpo = String(nome || "").normalize("NFD")
    .replace(/[̀-ͯ]/g, "")   // tira acento: nem todo sistema aceita
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "jogador";
  const d = quando.toISOString().slice(0, 10);
  return `clarim-${limpo}-${d}.json`;
}

/* Lê o que veio do arquivo. Devolve { erro } ou { perfil, save }.
   Nada aqui confia no conteúdo: cada campo é conferido e recortado. */
export function lerCopia(cru) {
  let dados;
  try { dados = JSON.parse(cru); }
  catch { return { erro: "formato" }; }

  if (!dados || typeof dados !== "object" || !MARCAS_ACEITAS.includes(dados.marca)) return { erro: "outro" };
  // Versão maior que a nossa: o arquivo veio de um app mais novo, e adivinhar
  // o que mudou é pior do que dizer que não dá.
  if (!Number.isInteger(dados.v) || dados.v > VERSAO) return { erro: "versao" };

  const p = objeto(dados.perfil);
  const nome = texto(p.name).trim();
  if (!nome) return { erro: "vazio" };

  const perfil = {
    name: nome,
    avatar: objeto(p.avatar),
    papel: p.papel === "pai" ? "pai" : "filho",
    idade: Number.isFinite(p.idade) ? Math.max(0, Math.min(120, Math.trunc(p.idade))) : null,
    leitor: typeof p.leitor === "boolean" ? p.leitor : null,
    pin: null,                                // a senha nunca vem do arquivo
  };

  const save = objeto(dados.save);
  if (!Object.keys(save).length) return { erro: "vazio" };

  return { perfil, save, criado: texto(dados.criado, 40) };
}

/**
 * Um save gravado ontem, lido pelo app de hoje.
 *
 * Mora aqui porque é o arquivo que torna isto comum: uma cópia salva hoje pode
 * ser aberta daqui a seis meses, num Clarim que ganhou campo novo no meio do
 * caminho. Mas vale para todo save — inclusive o que só envelheceu no próprio
 * aparelho, sem nunca ter virado arquivo.
 *
 * Sem esta mistura, um save sem `stats` derruba o app inteiro na tela de erro:
 * `stats.rounds` de um `stats` que não existe.
 *
 * `stats` precisa de mistura própria porque é aninhado. Espalhar só o nível de
 * cima traria o `stats` antigo inteiro, buraco e tudo — que é exatamente o que
 * o `{ ...blankSave(), ...save }` de antes fazia.
 */
export function juntarSave(vazio, lido) {
  return {
    ...vazio,
    ...objeto(lido),
    stats: { ...vazio.stats, ...objeto(objeto(lido).stats) },
  };
}

/* iPhone e iPad. O iPad com iPadOS se apresenta como Mac, e só o toque o
   denuncia: Mac de verdade não tem tela de toque. */
export function ehAppleMovel(nav = globalThis.navigator) {
  const ua = nav?.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && nav?.maxTouchPoints > 1);
}

/* Entrega o arquivo ao aparelho. Devolve true se salvou, false se não deu, e
   null se a pessoa desistiu no meio — aí a tela não diz nada, porque nada
   deu errado.

   No iPhone e no iPad o caminho é o menu Compartilhar, que tem "Salvar em
   Arquivos". O download comum, no app aberto pelo ícone da tela inicial,
   pode não salvar nada e não avisar: o clique "funciona", o nome do arquivo
   aparece na tela, e a cópia não existe. Para quem está guardando o
   progresso da criança antes de trocar de aparelho, isso é perder tudo
   achando que salvou.

   Só nos aparelhos da Apple, de propósito: no Android o download funciona,
   e o Chrome de lá nem aceita compartilhar arquivo .json. */
export async function baixar(nomeArquivo, conteudo, nav = globalThis.navigator) {
  if (ehAppleMovel(nav)) {
    try {
      const arquivo = new File([conteudo], nomeArquivo, { type: tipoDe(nomeArquivo) });
      if (nav.canShare?.({ files: [arquivo] })) {
        await nav.share({ files: [arquivo] });
        return true;
      }
    } catch (e) {
      if (e?.name === "AbortError") return null;
      // Qualquer outra recusa (permissão, tipo de arquivo): tenta o download.
    }
  }
  try {
    const blob = new Blob([conteudo], { type: tipoDe(nomeArquivo) });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Um instante antes de soltar: alguns navegadores ainda estão lendo.
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch { return false; }
}


const tipoDe = nome => /\.zip$/i.test(nome) ? "application/zip" : "application/json";


/* ---------- várias cópias num arquivo só ----------
   Três filhos eram três arquivos .json, e mandar .json pelo WhatsApp é
   pedir para o aplicativo trocar a extensão, abrir como texto ou separar
   os arquivos no caminho. Um .zip viaja como um pacote só.

   Feito à mão, sem biblioteca: o zip guarda os arquivos sem comprimir
   (método "store"), que é a parte do formato que cabe em sessenta linhas.
   Save é texto pequeno; comprimir não pagaria uma dependência nova. */

/* O nome de cada cópia dentro do zip. Dois filhos com o mesmo nome não
   podem virar o mesmo arquivo — o segundo apagaria o primeiro ao
   descompactar. */
export function nomesUnicos(nomes) {
  const vistos = new Map();
  return nomes.map(n => {
    const k = vistos.get(n) || 0;
    vistos.set(n, k + 1);
    return k ? n.replace(/\.json$/, `-${k + 1}.json`) : n;
  });
}

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (const b of bytes) c = TABELA_CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

const juntar = partes => {
  const tudo = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of partes) { tudo.set(p, i); i += p.length; }
  return tudo;
};

/* [{ nome, texto }] → bytes do .zip. */
export function montarZip(arquivos, quando = new Date()) {
  const enc = new TextEncoder();
  // Data e hora no formato do DOS, que é o que o zip entende. Sem isso o
  // descompactador mostra os arquivos como sendo de 1980.
  const hora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1);
  const dia = ((quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate();
  const locais = [], central = [];
  let pos = 0;
  for (const { nome, texto } of arquivos) {
    const n = enc.encode(nome), d = enc.encode(texto), crc = crc32(d);
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true);            // nome em UTF-8
    l.setUint16(10, hora, true); l.setUint16(12, dia, true);
    l.setUint32(14, crc, true); l.setUint32(18, d.length, true); l.setUint32(22, d.length, true);
    l.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true); c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(12, hora, true); c.setUint16(14, dia, true);
    c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true);
    c.setUint16(28, n.length, true);
    c.setUint32(42, pos, true);
    locais.push(new Uint8Array(l.buffer), n, d);
    central.push(new Uint8Array(c.buffer), n);
    pos += 30 + n.length + d.length;
  }
  const tamCentral = central.reduce((s, p) => s + p.length, 0);
  const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true);
  f.setUint32(12, tamCentral, true); f.setUint32(16, pos, true);
  return juntar([...locais, ...central, new Uint8Array(f.buffer)]);
}

/* Começa com "PK": é zip, seja qual for o nome que o WhatsApp deu. */
export const ehZip = bytes => bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 3 && bytes[3] === 4;

/* Bytes de um .zip → [{ nome, texto }] dos .json lá dentro, ou null se não
   der para ler.

   Também é fronteira de confiança, e por isso desconfia de tudo: no máximo
   50 arquivos, e o total descompactado não passa do mesmo teto de um .json
   avulso — um zip pequeno que vira gigabytes ao abrir é truque velho. Lê o
   zip que nós fizemos (sem compressão) e também o que alguém recompactou
   no computador (deflate), pelo descompactador que o navegador já tem. */
export async function lerZip(bytes, max = TAMANHO_MAX) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fim = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--)
    if (v.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  if (fim < 0) return null;
  const total = v.getUint16(fim + 10, true);
  let p = v.getUint32(fim + 16, true), resta = max;
  const dec = new TextDecoder(), saida = [];
  for (let k = 0; k < Math.min(total, 50); k++) {
    if (p + 46 > bytes.length || v.getUint32(p, true) !== 0x02014b50) return null;
    const metodo = v.getUint16(p + 10, true), comp = v.getUint32(p + 20, true);
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nome = dec.decode(bytes.subarray(p + 46, p + 46 + ln));
    p += 46 + ln + le + lc;
    // Pasta, lixo do Mac e o que não é cópia ficam de fora.
    if (!/\.json$/i.test(nome) || nome.includes("__MACOSX")) continue;
    if (local + 30 > bytes.length) return null;
    const ini = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const dados = bytes.subarray(ini, ini + comp);
    let cru = null;
    if (metodo === 0 && dados.length <= resta) cru = dados;
    else if (metodo === 8) cru = await inflar(dados, resta);
    if (!cru) continue;
    resta -= cru.length;
    saida.push({ nome, texto: dec.decode(cru) });
  }
  return saida;
}

async function inflar(dados, max) {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const leitor = new Blob([dados]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const pedacos = [];
    let n = 0;
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) break;
      n += value.length;
      if (n > max) { leitor.cancel(); return null; }
      pedacos.push(value);
    }
    return juntar(pedacos);
  } catch { return null; }
}
