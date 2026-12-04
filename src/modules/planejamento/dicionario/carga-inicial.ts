/**
 * Carga inicial do dicionário de tarefas — DADOS puros. Fonte: seção 4 de
 * `docs/superpowers/specs/2026-12-03-relatorios-por-tarefa-decisoes-equipe.md`, com os ajustes do §3 do spec do dicionário
 * (siglas do catálogo v2: PCI, TEL, SEG·LAN·CAM, HID·DIM·AGF/AGQ, CLI·DIM·ARC, ELE·DIM·PDA e os itens da disciplina SPDA).
 *
 * `siglaTipo` e `siglaSistema` são as siglas dos CATÁLOGOS (`EapCatalogo`), não as do código: o código é rótulo congelado
 * e usa abreviações próprias (AGF → sistema `AF`, HDT → `HID`, SPK → `SPR`, DTE → `DET`, ALM → `ALA`, PDA → `SPDA`).
 * A carga cria só o que falta e nunca altera um item existente — depois dela, quem manda é a tela.
 */
export type ItemInicial = {
  codigo: string;
  nome: string;
  /** Sigla OFICIAL da disciplina na versão vigente da nomenclatura; nulo nos itens `GER·…`. */
  siglaDisciplina: string | null;
  siglaTipo: string;
  siglaSistema: string | null;
  maeCodigo?: string;
};

export const SISTEMAS_NOVOS: { sigla: string; nome: string }[] = [
  { sigla: "FUN", nome: "Fundação" },
  { sigla: "INF", nome: "Infraestrutura" },
  { sigla: "SUP", nome: "Superestrutura" },
  { sigla: "CNT", nome: "Contenção" },
  { sigla: "ARC", nome: "Ar condicionado" },
  { sigla: "DUT", nome: "Dutos e difusão" },
  { sigla: "EXA", nome: "Exaustão e renovação" },
  { sigla: "CEN", nome: "Central de gás" },
  { sigla: "DIS", nome: "Distribuição de gás" },
  { sigla: "DAD", nome: "Dados" },
  { sigla: "CAM", nome: "CFTV" },
];

function de(disciplina: string | null) {
  return (codigo: string, nome: string, siglaTipo: string, siglaSistema: string | null = null, maeCodigo?: string): ItemInicial => ({
    codigo,
    nome,
    siglaDisciplina: disciplina,
    siglaTipo,
    siglaSistema,
    ...(maeCodigo ? { maeCodigo } : {}),
  });
}

const est = de("EST");
const fun = de("FUN");
const ele = de("ELE");
const hid = de("HID");
const pci = de("PCI");
const cli = de("CLI");
const gas = de("GAS");
const tel = de("TEL");
const seg = de("SEG");
const pda = de("PDA");
const ger = de(null);

export const ITENS_INICIAIS: ItemInicial[] = [
  // Estrutura (conferida pela equipe, R33)
  est("EST·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  est("EST·LAN·SUP", "LANÇAMENTO ESTRUTURAL DA SUPERESTRUTURA", "LAN", "SUP"),
  est("EST·DIM·SUP", "DIMENSIONAMENTO DA SUPERESTRUTURA", "DIM", "SUP"),
  est("EST·MOD·SUP", "MODELAGEM SUPERESTRUTURA", "MOD", "SUP"),
  est("EST·DET·SUP", "DETALHAMENTO DA SUPERESTRUTURA", "DET", "SUP"),
  est("EST·DOC·SUP", "ELABORAÇÃO DE PRANCHAS DA SUPERESTRUTURA", "DOC", "SUP"),
  est("EST·DIM·FUN", "DIMENSIONAMENTO DE FUNDAÇÃO", "DIM", "FUN"),
  est("EST·MOD·FUN", "MODELAGEM DE FUNDAÇÃO", "MOD", "FUN"),
  est("EST·DOC·FUN", "ELABORAÇÃO DE PRANCHAS DE FUNDAÇÃO", "DOC", "FUN"),
  est("EST·COM·GER", "COMPATIBILIZAÇÃO ESTRUTURAL", "CMP"),
  est("EST·REV·GER", "REVISÃO DO PROJETO ESTRUTURAL", "REV"),
  est("EST·EMI·GER", "EMISSÃO DOS DOCUMENTOS ESTRUTURAIS", "EMT"),
  // Fundações (disciplina própria, R35)
  fun("FUN·ANA·GER", "ANÁLISE DE SONDAGEM E PREMISSAS", "ANA"),
  fun("FUN·DIM·FUN", "DIMENSIONAMENTO DE FUNDAÇÃO", "DIM", "FUN"),
  fun("FUN·MOD·FUN", "MODELAGEM DE FUNDAÇÃO", "MOD", "FUN"),
  fun("FUN·DET·FUN", "DETALHAMENTO DE FUNDAÇÃO", "DET", "FUN"),
  fun("FUN·DOC·FUN", "ELABORAÇÃO DE PRANCHAS DE FUNDAÇÃO", "DOC", "FUN"),
  fun("FUN·COM·GER", "COMPATIBILIZAÇÃO DE FUNDAÇÃO", "CMP"),
  fun("FUN·REV·GER", "REVISÃO DO PROJETO DE FUNDAÇÃO", "REV"),
  fun("FUN·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE FUNDAÇÃO", "EMT"),
  // Elétrica
  ele("ELE·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  ele("ELE·LEV·GER", "LEVANTAMENTO DE CARGAS E DEMANDA", "LEV"),
  ele("ELE·LAN·GER", "LANÇAMENTO DE PONTOS", "LAN"),
  ele("ELE·LAN·ILU", "LANÇAMENTO DE PONTOS DE ILUMINAÇÃO", "LAN", "ILU", "ELE·LAN·GER"),
  ele("ELE·LAN·TOM", "LANÇAMENTO DE PONTOS DE TOMADAS", "LAN", "TOM", "ELE·LAN·GER"),
  ele("ELE·LAN·FOR", "LANÇAMENTO DE PONTOS DE FORÇA", "LAN", "FOR", "ELE·LAN·GER"),
  ele("ELE·LAN·GER-02", "LANÇAMENTO DE CONDUTOS E ELETRODUTOS", "LAN"),
  ele("ELE·DIM·GER", "DIMENSIONAMENTO ELÉTRICO", "DIM"),
  ele("ELE·DIM·QUA", "DIMENSIONAMENTO DE QUADROS E CIRCUITOS", "DIM", "QUA", "ELE·DIM·GER"),
  ele("ELE·DIM·MED", "DIMENSIONAMENTO DA ENTRADA DE ENERGIA E MEDIÇÃO", "DIM", "MED", "ELE·DIM·GER"),
  ele("ELE·DIM·ATE", "DIMENSIONAMENTO DE ATERRAMENTO", "DIM", "ATE", "ELE·DIM·GER"),
  ele("ELE·DIM·PDA", "DIMENSIONAMENTO DE SPDA", "DIM", "SPDA", "ELE·DIM·GER"),
  ele("ELE·MOD·GER", "MODELAGEM ELÉTRICA", "MOD"),
  ele("ELE·DET·QUA", "DETALHAMENTO DE QUADROS E DIAGRAMAS", "DET", "QUA"),
  ele("ELE·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  ele("ELE·COM·GER", "COMPATIBILIZAÇÃO ELÉTRICA", "CMP"),
  ele("ELE·REV·GER", "REVISÃO DO PROJETO ELÉTRICO", "REV"),
  ele("ELE·EMI·GER", "EMISSÃO DOS DOCUMENTOS ELÉTRICOS", "EMT"),
  // Hidrossanitário
  hid("HID·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  hid("HID·DIM·GER", "DIMENSIONAMENTO HIDROSSANITÁRIO", "DIM"),
  hid("HID·DIM·AGF", "DIMENSIONAMENTO DE ÁGUA FRIA", "DIM", "AF", "HID·DIM·GER"),
  hid("HID·DIM·AGQ", "DIMENSIONAMENTO DE ÁGUA QUENTE", "DIM", "AQ", "HID·DIM·GER"),
  hid("HID·DIM·REC", "DIMENSIONAMENTO DE RECALQUE", "DIM", "REC", "HID·DIM·GER"),
  hid("HID·DIM·RES", "DIMENSIONAMENTO DE RESERVAÇÃO", "DIM", "RES", "HID·DIM·GER"),
  hid("HID·DIM·ESG", "DIMENSIONAMENTO DE ESGOTO", "DIM", "ESG", "HID·DIM·GER"),
  hid("HID·DIM·PLU", "DIMENSIONAMENTO DE ÁGUAS PLUVIAIS", "DIM", "PLU", "HID·DIM·GER"),
  hid("HID·MOD·GER", "MODELAGEM HIDROSSANITÁRIA", "MOD"),
  hid("HID·LAN·GER", "LANÇAMENTO DE TUBULAÇÕES E PEÇAS", "LAN"),
  hid("HID·DET·GER", "DETALHAMENTO DE SHAFTS, ISOMÉTRICOS E ÁREAS TÉCNICAS", "DET"),
  hid("HID·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  hid("HID·COM·GER", "COMPATIBILIZAÇÃO HIDROSSANITÁRIA", "CMP"),
  hid("HID·REV·GER", "REVISÃO DO PROJETO HIDROSSANITÁRIO", "REV"),
  hid("HID·EMI·GER", "EMISSÃO DOS DOCUMENTOS HIDROSSANITÁRIOS", "EMT"),
  // Incêndio (PCI na v2)
  pci("PCI·ANA·GER", "ANÁLISE DE ARQUITETURA E EXIGÊNCIAS DO PPCI", "ANA"),
  pci("PCI·DIM·HDT", "DIMENSIONAMENTO DE HIDRANTES", "DIM", "HID"),
  pci("PCI·DIM·SPK", "DIMENSIONAMENTO DE SPRINKLERS", "DIM", "SPR"),
  pci("PCI·LAN·EXT", "DISTRIBUIÇÃO DE EXTINTORES", "LAN", "EXT"),
  pci("PCI·LAN·DTE", "LANÇAMENTO DE DETECÇÃO", "LAN", "DET"),
  pci("PCI·LAN·ALM", "LANÇAMENTO DE ALARME", "LAN", "ALA"),
  pci("PCI·LAN·ROT", "ROTAS DE FUGA E SINALIZAÇÃO", "LAN", "ROT"),
  pci("PCI·MOD·GER", "MODELAGEM DE INCÊNDIO", "MOD"),
  pci("PCI·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  pci("PCI·COM·GER", "COMPATIBILIZAÇÃO DE INCÊNDIO", "CMP"),
  pci("PCI·REV·GER", "REVISÃO DO PROJETO DE INCÊNDIO", "REV"),
  pci("PCI·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE INCÊNDIO", "EMT"),
  // Climatização
  cli("CLI·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  cli("CLI·CAL·GER", "CÁLCULO DE CARGA TÉRMICA", "CAL"),
  cli("CLI·DIM·ARC", "DIMENSIONAMENTO DO AR CONDICIONADO", "DIM", "ARC"),
  cli("CLI·DIM·DUT", "DIMENSIONAMENTO DE DUTOS E DIFUSÃO", "DIM", "DUT"),
  cli("CLI·DIM·EXA", "DIMENSIONAMENTO DE EXAUSTÃO E RENOVAÇÃO", "DIM", "EXA"),
  cli("CLI·MOD·GER", "MODELAGEM DE CLIMATIZAÇÃO", "MOD"),
  cli("CLI·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  cli("CLI·COM·GER", "COMPATIBILIZAÇÃO DE CLIMATIZAÇÃO", "CMP"),
  cli("CLI·REV·GER", "REVISÃO DO PROJETO DE CLIMATIZAÇÃO", "REV"),
  cli("CLI·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE CLIMATIZAÇÃO", "EMT"),
  // Gás
  gas("GAS·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  gas("GAS·DIM·CEN", "DIMENSIONAMENTO DA CENTRAL DE GÁS", "DIM", "CEN"),
  gas("GAS·DIM·DIS", "DIMENSIONAMENTO DA REDE DE DISTRIBUIÇÃO", "DIM", "DIS"),
  gas("GAS·MOD·GER", "MODELAGEM DE GÁS", "MOD"),
  gas("GAS·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  gas("GAS·COM·GER", "COMPATIBILIZAÇÃO DE GÁS", "CMP"),
  gas("GAS·REV·GER", "REVISÃO DO PROJETO DE GÁS", "REV"),
  gas("GAS·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE GÁS", "EMT"),
  // Telecomunicações (Cabeamento saiu na v2)
  tel("TEL·ANA·GER", "ANÁLISE DE ARQUITETURA E PREMISSAS", "ANA"),
  tel("TEL·LAN·DAD", "LANÇAMENTO DO CABEAMENTO ESTRUTURADO", "LAN", "DAD"),
  tel("TEL·MOD·GER", "MODELAGEM DE TELECOMUNICAÇÕES", "MOD"),
  tel("TEL·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  tel("TEL·COM·GER", "COMPATIBILIZAÇÃO DE TELECOMUNICAÇÕES", "CMP"),
  tel("TEL·REV·GER", "REVISÃO DO PROJETO DE TELECOMUNICAÇÕES", "REV"),
  tel("TEL·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE TELECOMUNICAÇÕES", "EMT"),
  // Segurança e Alarme
  seg("SEG·LAN·CAM", "LANÇAMENTO DE CFTV E SEGURANÇA", "LAN", "CAM"),
  // SPDA contratado separado (padrão do R35)
  pda("PDA·DIM·PDA", "DIMENSIONAMENTO DE SPDA", "DIM", "SPDA"),
  pda("PDA·MOD·GER", "MODELAGEM DE SPDA", "MOD"),
  pda("PDA·DOC·GER", "ELABORAÇÃO DE PRANCHAS", "DOC"),
  pda("PDA·REV·GER", "REVISÃO DO PROJETO DE SPDA", "REV"),
  pda("PDA·EMI·GER", "EMISSÃO DOS DOCUMENTOS DE SPDA", "EMT"),
  // Geral (processo, sem disciplina técnica)
  ger("GER·PLA·GER", "PLANEJAMENTO DO PROJETO", "PLN"),
  ger("GER·RCL·GER", "REUNIÃO COM O CLIENTE", "RCL"),
  ger("GER·RIN·GER", "REUNIÃO INTERNA", "RIN"),
];
