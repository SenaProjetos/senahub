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
  est("EST·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  est("EST·LAN·SUP", "Lançamento estrutural da superestrutura", "LAN", "SUP"),
  est("EST·DIM·SUP", "Dimensionamento da superestrutura", "DIM", "SUP"),
  est("EST·MOD·SUP", "Modelagem superestrutura", "MOD", "SUP"),
  est("EST·DET·SUP", "Detalhamento da superestrutura", "DET", "SUP"),
  est("EST·DOC·SUP", "Elaboração de pranchas da superestrutura", "DOC", "SUP"),
  est("EST·DIM·FUN", "Dimensionamento de fundação", "DIM", "FUN"),
  est("EST·MOD·FUN", "Modelagem de fundação", "MOD", "FUN"),
  est("EST·DOC·FUN", "Elaboração de pranchas de fundação", "DOC", "FUN"),
  est("EST·COM·GER", "Compatibilização estrutural", "CMP"),
  est("EST·REV·GER", "Revisão do projeto estrutural", "REV"),
  est("EST·EMI·GER", "Emissão dos documentos estruturais", "EMT"),
  // Fundações (disciplina própria, R35)
  fun("FUN·ANA·GER", "Análise de sondagem e premissas", "ANA"),
  fun("FUN·DIM·FUN", "Dimensionamento de fundação", "DIM", "FUN"),
  fun("FUN·MOD·FUN", "Modelagem de fundação", "MOD", "FUN"),
  fun("FUN·DET·FUN", "Detalhamento de fundação", "DET", "FUN"),
  fun("FUN·DOC·FUN", "Elaboração de pranchas de fundação", "DOC", "FUN"),
  fun("FUN·COM·GER", "Compatibilização de fundação", "CMP"),
  fun("FUN·REV·GER", "Revisão do projeto de fundação", "REV"),
  fun("FUN·EMI·GER", "Emissão dos documentos de fundação", "EMT"),
  // Elétrica
  ele("ELE·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  ele("ELE·LEV·GER", "Levantamento de cargas e demanda", "LEV"),
  ele("ELE·LAN·GER", "Lançamento de pontos", "LAN"),
  ele("ELE·LAN·ILU", "Lançamento de pontos de iluminação", "LAN", "ILU", "ELE·LAN·GER"),
  ele("ELE·LAN·TOM", "Lançamento de pontos de tomadas", "LAN", "TOM", "ELE·LAN·GER"),
  ele("ELE·LAN·FOR", "Lançamento de pontos de força", "LAN", "FOR", "ELE·LAN·GER"),
  ele("ELE·LAN·GER-02", "Lançamento de condutos e eletrodutos", "LAN"),
  ele("ELE·DIM·GER", "Dimensionamento elétrico", "DIM"),
  ele("ELE·DIM·QUA", "Dimensionamento de quadros e circuitos", "DIM", "QUA", "ELE·DIM·GER"),
  ele("ELE·DIM·MED", "Dimensionamento da entrada de energia e medição", "DIM", "MED", "ELE·DIM·GER"),
  ele("ELE·DIM·ATE", "Dimensionamento de aterramento", "DIM", "ATE", "ELE·DIM·GER"),
  ele("ELE·DIM·PDA", "Dimensionamento de SPDA", "DIM", "SPDA", "ELE·DIM·GER"),
  ele("ELE·MOD·GER", "Modelagem elétrica", "MOD"),
  ele("ELE·DET·QUA", "Detalhamento de quadros e diagramas", "DET", "QUA"),
  ele("ELE·DOC·GER", "Elaboração de pranchas", "DOC"),
  ele("ELE·COM·GER", "Compatibilização elétrica", "CMP"),
  ele("ELE·REV·GER", "Revisão do projeto elétrico", "REV"),
  ele("ELE·EMI·GER", "Emissão dos documentos elétricos", "EMT"),
  // Hidrossanitário
  hid("HID·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  hid("HID·DIM·GER", "Dimensionamento hidrossanitário", "DIM"),
  hid("HID·DIM·AGF", "Dimensionamento de água fria", "DIM", "AF", "HID·DIM·GER"),
  hid("HID·DIM·AGQ", "Dimensionamento de água quente", "DIM", "AQ", "HID·DIM·GER"),
  hid("HID·DIM·REC", "Dimensionamento de recalque", "DIM", "REC", "HID·DIM·GER"),
  hid("HID·DIM·RES", "Dimensionamento de reservação", "DIM", "RES", "HID·DIM·GER"),
  hid("HID·DIM·ESG", "Dimensionamento de esgoto", "DIM", "ESG", "HID·DIM·GER"),
  hid("HID·DIM·PLU", "Dimensionamento de águas pluviais", "DIM", "PLU", "HID·DIM·GER"),
  hid("HID·MOD·GER", "Modelagem hidrossanitária", "MOD"),
  hid("HID·LAN·GER", "Lançamento de tubulações e peças", "LAN"),
  hid("HID·DET·GER", "Detalhamento de shafts, isométricos e áreas técnicas", "DET"),
  hid("HID·DOC·GER", "Elaboração de pranchas", "DOC"),
  hid("HID·COM·GER", "Compatibilização hidrossanitária", "CMP"),
  hid("HID·REV·GER", "Revisão do projeto hidrossanitário", "REV"),
  hid("HID·EMI·GER", "Emissão dos documentos hidrossanitários", "EMT"),
  // Incêndio (PCI na v2)
  pci("PCI·ANA·GER", "Análise de arquitetura e exigências do PPCI", "ANA"),
  pci("PCI·DIM·HDT", "Dimensionamento de hidrantes", "DIM", "HID"),
  pci("PCI·DIM·SPK", "Dimensionamento de sprinklers", "DIM", "SPR"),
  pci("PCI·LAN·EXT", "Distribuição de extintores", "LAN", "EXT"),
  pci("PCI·LAN·DTE", "Lançamento de detecção", "LAN", "DET"),
  pci("PCI·LAN·ALM", "Lançamento de alarme", "LAN", "ALA"),
  pci("PCI·LAN·ROT", "Rotas de fuga e sinalização", "LAN", "ROT"),
  pci("PCI·MOD·GER", "Modelagem de incêndio", "MOD"),
  pci("PCI·DOC·GER", "Elaboração de pranchas", "DOC"),
  pci("PCI·COM·GER", "Compatibilização de incêndio", "CMP"),
  pci("PCI·REV·GER", "Revisão do projeto de incêndio", "REV"),
  pci("PCI·EMI·GER", "Emissão dos documentos de incêndio", "EMT"),
  // Climatização
  cli("CLI·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  cli("CLI·CAL·GER", "Cálculo de carga térmica", "CAL"),
  cli("CLI·DIM·ARC", "Dimensionamento do ar condicionado", "DIM", "ARC"),
  cli("CLI·DIM·DUT", "Dimensionamento de dutos e difusão", "DIM", "DUT"),
  cli("CLI·DIM·EXA", "Dimensionamento de exaustão e renovação", "DIM", "EXA"),
  cli("CLI·MOD·GER", "Modelagem de climatização", "MOD"),
  cli("CLI·DOC·GER", "Elaboração de pranchas", "DOC"),
  cli("CLI·COM·GER", "Compatibilização de climatização", "CMP"),
  cli("CLI·REV·GER", "Revisão do projeto de climatização", "REV"),
  cli("CLI·EMI·GER", "Emissão dos documentos de climatização", "EMT"),
  // Gás
  gas("GAS·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  gas("GAS·DIM·CEN", "Dimensionamento da central de gás", "DIM", "CEN"),
  gas("GAS·DIM·DIS", "Dimensionamento da rede de distribuição", "DIM", "DIS"),
  gas("GAS·MOD·GER", "Modelagem de gás", "MOD"),
  gas("GAS·DOC·GER", "Elaboração de pranchas", "DOC"),
  gas("GAS·COM·GER", "Compatibilização de gás", "CMP"),
  gas("GAS·REV·GER", "Revisão do projeto de gás", "REV"),
  gas("GAS·EMI·GER", "Emissão dos documentos de gás", "EMT"),
  // Telecomunicações (Cabeamento saiu na v2)
  tel("TEL·ANA·GER", "Análise de arquitetura e premissas", "ANA"),
  tel("TEL·LAN·DAD", "Lançamento do cabeamento estruturado", "LAN", "DAD"),
  tel("TEL·MOD·GER", "Modelagem de telecomunicações", "MOD"),
  tel("TEL·DOC·GER", "Elaboração de pranchas", "DOC"),
  tel("TEL·COM·GER", "Compatibilização de telecomunicações", "CMP"),
  tel("TEL·REV·GER", "Revisão do projeto de telecomunicações", "REV"),
  tel("TEL·EMI·GER", "Emissão dos documentos de telecomunicações", "EMT"),
  // Segurança e Alarme
  seg("SEG·LAN·CAM", "Lançamento de CFTV e segurança", "LAN", "CAM"),
  // SPDA contratado separado (padrão do R35)
  pda("PDA·DIM·PDA", "Dimensionamento de SPDA", "DIM", "SPDA"),
  pda("PDA·MOD·GER", "Modelagem de SPDA", "MOD"),
  pda("PDA·DOC·GER", "Elaboração de pranchas", "DOC"),
  pda("PDA·REV·GER", "Revisão do projeto de SPDA", "REV"),
  pda("PDA·EMI·GER", "Emissão dos documentos de SPDA", "EMT"),
  // Geral (processo, sem disciplina técnica)
  ger("GER·PLA·GER", "Planejamento do projeto", "PLN"),
  ger("GER·RCL·GER", "Reunião com o cliente", "RCL"),
  ger("GER·RIN·GER", "Reunião interna", "RIN"),
];
