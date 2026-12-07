import { describe, expect, it } from "vitest";
import {
  arrecadacaoBarrasConfere,
  barrasDaArrecadacao,
  barrasDaLinhaDigitavel,
  boletoBarrasConfere,
  lerBarrasBoleto,
  mod10,
  mod11Arrecadacao,
  mod11Boleto,
  vencimentoDoFator,
} from "./boleto";
import { chaveValida, lerChave } from "./chave";
import { lerTextoColado, mesclarLeituras, MOTIVO_DV_LINHA, MOTIVO_PIX } from "./ler";
import { brCodeValido, crc16, lerPix } from "./pix";
import { acharCodigo, dataDoTexto, dinheiroDoTexto, documentosNoTexto, dobrar, lerTextoDeDocumento } from "./texto";
import { lerXmlNota, XmlNaoReconhecido } from "./xml-nota";

const HOJE = "2026-12-07";

// ---------------------------------------------------------------- geradores (montam códigos válidos)

/** Boleto: banco, fator, centavos e campo livre (25) → { barras, linha }. */
function boleto(banco: string, fator: number, centavos: number, livre: string) {
  const semDv = banco + "9" + String(fator).padStart(4, "0") + String(centavos).padStart(10, "0") + livre;
  const dv = mod11Boleto(semDv);
  const barras = semDv.slice(0, 4) + dv + semDv.slice(4);
  const c1 = barras.slice(0, 4) + barras.slice(19, 24);
  const c2 = barras.slice(24, 34);
  const c3 = barras.slice(34, 44);
  const linha = `${c1}${mod10(c1)}${c2}${mod10(c2)}${c3}${mod10(c3)}${barras[4]}${barras.slice(5, 19)}`;
  return { barras, linha };
}

/** Arrecadação: segmento, identificador (6–9), centavos e o resto (29) → { barras, linha }. */
function arrecadacao(segmento: string, id: string, centavos: number, resto: string) {
  const semDv = "8" + segmento + id + String(centavos).padStart(11, "0") + resto;
  const dvDe = id === "6" || id === "7" ? mod10 : mod11Arrecadacao;
  const barras = semDv.slice(0, 3) + dvDe(semDv) + semDv.slice(3);
  let linha = "";
  for (let b = 0; b < 4; b++) {
    const bloco = barras.slice(b * 11, b * 11 + 11);
    linha += bloco + dvDe(bloco);
  }
  return { barras, linha };
}

function dvNfe(c43: string): string {
  let soma = 0;
  let peso = 2;
  for (let i = c43.length - 1; i >= 0; i--) {
    soma += Number(c43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  return String(resto < 2 ? 0 : 11 - resto);
}

const CNPJ = "11222333000181";
const CHAVE_NFE = (() => {
  const c43 = "35" + "2412" + CNPJ + "55" + "001" + "000001234" + "1" + "00001234";
  return c43 + dvNfe(c43);
})();
const CHAVE_NFSE = "3550308" + "1" + "2" + CNPJ + "0000000000123" + "2412" + "123456789" + "7";

function brCode(campos: [string, string][]): string {
  const corpo = campos.map(([id, v]) => id + String(v.length).padStart(2, "0") + v).join("") + "6304";
  return corpo + crc16(corpo);
}

const conta = "0014br.gov.bcb.pix" + "0136" + "123e4567-e89b-12d3-a456-426614174000";
const PIX = brCode([
  ["00", "01"],
  ["26", conta],
  ["52", "0000"],
  ["53", "986"],
  ["54", "150.75"],
  ["58", "BR"],
  ["59", "FULANO DE TAL LTDA"],
  ["60", "RECIFE"],
  ["62", "0503***"],
]);

// ---------------------------------------------------------------- boleto

describe("boleto", () => {
  it("módulo 10 confere à mão (campo 1 do BB)", () => {
    expect(mod10("001900000")).toBe(9);
  });

  it("linha digitável vira o código de barras e lê valor e vencimento", () => {
    const { barras, linha } = boleto("341", 1000 + 1000, 123456, "1".repeat(25));
    expect(barrasDaLinhaDigitavel(linha)).toBe(barras);
    expect(boletoBarrasConfere(barras)).toBe(true);
    const l = lerBarrasBoleto(barras, HOJE, "linha");
    expect(l.valor).toEqual({ valor: 1234.56, confianca: "exato" });
    // Fator 2000 no ciclo novo = 22/02/2025 + 1000 dias.
    expect(l.vencimento?.valor).toBe("2027-11-19");
    expect(l.forma?.valor).toBe("Boleto");
    expect(l.notas.join(" ")).toContain("Itaú");
  });

  it("um dígito trocado derruba a linha", () => {
    const { linha } = boleto("001", 2000, 5000, "2".repeat(25));
    const errada = linha.slice(0, 12) + ((Number(linha[12]) + 1) % 10) + linha.slice(13);
    expect(barrasDaLinhaDigitavel(errada)).toBeNull();
  });

  it("fator de vencimento escolhe o ciclo mais perto de hoje", () => {
    // Fator 1000: 03/07/2000 no ciclo antigo, 22/02/2025 no novo.
    expect(vencimentoDoFator(1000, HOJE)).toBe("2025-02-22");
    expect(vencimentoDoFator(1000, "2000-07-01")).toBe("2000-07-03");
    expect(vencimentoDoFator(0, HOJE)).toBeNull();
  });

  it("boleto sem valor no código avisa", () => {
    const { barras } = boleto("237", 2000, 0, "3".repeat(25));
    const l = lerBarrasBoleto(barras, HOJE, "barras");
    expect(l.valor).toBeUndefined();
    expect(l.notas.join(" ")).toMatch(/não traz valor/);
  });
});

describe("arrecadação", () => {
  it("lê valor em reais com identificador 6 (módulo 10)", () => {
    const { barras, linha } = arrecadacao("3", "6", 18990, "0".repeat(29));
    expect(arrecadacaoBarrasConfere(barras)).toBe(true);
    expect(barrasDaArrecadacao(linha)).toBe(barras);
    const r = lerTextoColado(linha, HOJE);
    expect(r.ok && r.leitura.valor?.valor).toBe(189.9);
  });

  it("identificador 8 usa módulo 11", () => {
    const { linha } = arrecadacao("2", "8", 5000, "9".repeat(29));
    const r = lerTextoColado(linha, HOJE);
    expect(r.ok && r.leitura.origem).toBe("arrecadacao");
    expect(r.ok && r.leitura.valor?.valor).toBe(50);
  });

  it("identificador 7 não traz valor em reais", () => {
    const { linha } = arrecadacao("5", "7", 5000, "1".repeat(29));
    const r = lerTextoColado(linha, HOJE);
    expect(r.ok && r.leitura.valor).toBeUndefined();
  });
});

// ---------------------------------------------------------------- PIX

describe("PIX", () => {
  it("CRC16 CCITT-FALSE do vetor padrão", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("lê valor e recebedor", () => {
    expect(brCodeValido(PIX)).toBe(PIX);
    const l = lerPix(PIX);
    expect(l.valor?.valor).toBe(150.75);
    expect(l.emitente?.valor.nome).toBe("FULANO DE TAL LTDA");
    expect(l.forma?.valor).toBe("PIX");
    expect(l.notas.join(" ")).toContain("123e4567");
  });

  it("aceita quebra de linha no meio e recusa CRC errado", () => {
    expect(brCodeValido(PIX.slice(0, 30) + "\n" + PIX.slice(30))).toBe(PIX);
    const r = lerTextoColado(PIX.replace("150.75", "950.75"), HOJE);
    expect(r).toEqual({ ok: false, motivo: MOTIVO_PIX });
  });
});

// ---------------------------------------------------------------- chave

describe("chave de acesso", () => {
  it("NF-e: emitente, número e mês", () => {
    expect(chaveValida(CHAVE_NFE.replace(/(\d{4})/g, "$1 "))).toBe(CHAVE_NFE);
    const l = lerChave(CHAVE_NFE);
    expect(l.origem).toBe("chave_nfe");
    expect(l.emitente?.valor.documento).toBe(CNPJ);
    expect(l.numeroDocumento?.valor).toBe("1234");
    expect(l.competencia?.valor).toBe("2024-12");
  });

  it("NFS-e nacional: inscrição, número e mês", () => {
    const l = lerChave(CHAVE_NFSE);
    expect(l.origem).toBe("chave_nfse");
    expect(l.emitente?.valor.documento).toBe(CNPJ);
    expect(l.numeroDocumento?.valor).toBe("123");
    expect(l.competencia?.valor).toBe("2024-12");
  });

  it("NFS-e de prestador pessoa física guarda o CPF", () => {
    const chave = "3550308" + "1" + "1" + "000" + "52998224725" + "0000000000007" + "2501" + "000000001" + "0";
    expect(lerChave(chave).emitente?.valor.documento).toBe("52998224725");
  });
});

// ---------------------------------------------------------------- XML

const NFE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe" versao="4.00"><NFe><infNFe Id="NFe${CHAVE_NFE}" versao="4.00">
<ide><nNF>1234</nNF><dhEmi>2024-12-10T10:00:00-03:00</dhEmi></ide>
<emit><CNPJ>${CNPJ}</CNPJ><xNome>Fornecedor Exemplo Ltda</xNome></emit>
<dest><CNPJ>99888777000166</CNPJ><xNome>Escritório</xNome></dest>
<total><ICMSTot><vNF>2500.00</vNF></ICMSTot><retTrib><vRetPIS>16.25</vRetPIS><vIRRF>37.50</vIRRF><vRetCSLL>0.00</vRetCSLL></retTrib></total>
<cobr><dup><nDup>001</nDup><dVenc>2025-01-10</dVenc><vDup>1250.00</vDup></dup><dup><nDup>002</nDup><dVenc>2025-02-10</dVenc><vDup>1250.00</vDup></dup></cobr>
</infNFe></NFe></nfeProc>`;

const NFSE_NACIONAL_XML = `<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.00"><infNFSe Id="NFS${CHAVE_NFSE}">
<nNFSe>123</nNFSe>
<emit><CNPJ>${CNPJ}</CNPJ><xNome>Projetos Elétricos SA</xNome></emit>
<valores><vISSQN>50.00</vISSQN><vLiq>900.00</vLiq></valores>
<DPS><infDPS Id="DPS1"><dhEmi>2024-12-05T09:00:00-03:00</dhEmi><dCompet>2024-11-30</dCompet>
<prest><CNPJ>${CNPJ}</CNPJ></prest><toma><CNPJ>99888777000166</CNPJ><xNome>Escritório</xNome></toma>
<serv><cServ><xDescServ>Projeto de instalações elétricas</xDescServ></cServ></serv>
<valores><vServPrest><vServ>1000.00</vServ></vServPrest><trib><tribMun><tribISSQN>1</tribISSQN><tpRetISSQN>2</tpRetISSQN></tribMun>
<tribFed><piscofins><CST>01</CST><vPis>6.50</vPis><vCofins>30.00</vCofins><tpRetPisCofins>1</tpRetPisCofins></piscofins><vRetIRRF>15.00</vRetIRRF></tribFed></trib></valores>
</infDPS></DPS></infNFSe></NFSe>`;

const ABRASF_XML = `<?xml version="1.0"?>
<CompNfse><Nfse><InfNfse><Numero>2024000000000077</Numero><DataEmissao>2024-12-02T08:00:00</DataEmissao><Competencia>2024-12-01</Competencia>
<Servico><Valores><ValorServicos>800.00</ValorServicos><IssRetido>1</IssRetido><ValorIss>40.00</ValorIss><ValorIr>12.00</ValorIr></Valores><Discriminacao>Consultoria BIM</Discriminacao></Servico>
<PrestadorServico><IdentificacaoPrestador><Cnpj>${CNPJ}</Cnpj></IdentificacaoPrestador><RazaoSocial>Consultoria XYZ</RazaoSocial></PrestadorServico>
<TomadorServico><IdentificacaoTomador><CpfCnpj><Cnpj>99888777000166</Cnpj></CpfCnpj></IdentificacaoTomador></TomadorServico>
</InfNfse></Nfse></CompNfse>`;

describe("XML de nota", () => {
  it("NF-e: valor, duplicatas, retenções e pessoas", () => {
    const l = lerXmlNota(NFE_XML);
    expect(l.origem).toBe("nfe_xml");
    expect(l.chaveNfe?.valor).toBe(CHAVE_NFE);
    expect(l.valor?.valor).toBe(2500);
    expect(l.numeroDocumento?.valor).toBe("1234");
    expect(l.vencimento?.valor).toBe("2025-01-10");
    expect(l.parcelas).toHaveLength(2);
    expect(l.retencoes?.valor).toEqual({ pis: 16.25, irrf: 37.5 });
    expect(l.emitente?.valor).toEqual({ documento: CNPJ, nome: "Fornecedor Exemplo Ltda" });
    expect(l.destinatario?.valor.documento).toBe("99888777000166");
    expect(l.competencia?.valor).toBe("2024-12");
  });

  it("NFS-e nacional: ISS retido pelo tomador e PIS/COFINS retidos", () => {
    const l = lerXmlNota(NFSE_NACIONAL_XML);
    expect(l.origem).toBe("nfse_xml");
    expect(l.chaveNfe?.valor).toBe(CHAVE_NFSE);
    expect(l.valor?.valor).toBe(1000);
    expect(l.competencia?.valor).toBe("2024-11");
    expect(l.emissao?.valor).toBe("2024-12-05");
    expect(l.retencoes?.valor).toEqual({ iss: 50, irrf: 15, pis: 6.5, cofins: 30 });
    expect(l.emitente?.valor.nome).toBe("Projetos Elétricos SA");
    expect(l.descricao?.valor).toContain("instalações elétricas");
  });

  it("NFS-e ABRASF", () => {
    const l = lerXmlNota(ABRASF_XML);
    expect(l.rotulo).toContain("municipal");
    expect(l.valor?.valor).toBe(800);
    expect(l.retencoes?.valor).toEqual({ iss: 40, irrf: 12 });
    expect(l.emitente?.valor).toEqual({ documento: CNPJ, nome: "Consultoria XYZ" });
    expect(l.destinatario?.valor.documento).toBe("99888777000166");
    // Número longo sai como texto exato (Number() perderia dígitos).
    expect(l.numeroDocumento?.valor).toBe("2024000000000077");
    const longo = lerXmlNota(ABRASF_XML.replace("2024000000000077", "0020240000000000077"));
    expect(longo.numeroDocumento?.valor).toBe("20240000000000077");
  });

  it("recusa DOCTYPE, XML que não é nota e lixo", () => {
    expect(() => lerXmlNota('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><x/>')).toThrow(XmlNaoReconhecido);
    expect(() => lerXmlNota("<pedido><item/></pedido>")).toThrow(/não é de NF-e/);
    expect(() => lerXmlNota("")).toThrow(XmlNaoReconhecido);
  });
});

// ---------------------------------------------------------------- texto

describe("texto do documento", () => {
  it("auxiliares: data, dinheiro, documentos, dobrar", () => {
    expect(dataDoTexto("venc 31/01/2025 x")).toBe("2025-01-31");
    expect(dataDoTexto("31/02/2025")).toBeNull();
    expect(dataDoTexto("05.03.26")).toBe("2026-03-05");
    expect(dinheiroDoTexto("R$ 1.234,56")).toBe(1234.56);
    expect(dinheiroDoTexto("89,90 reais")).toBe(89.9);
    expect(documentosNoTexto("CNPJ 11.222.333/0001-81 e 11.222.333/0001-82 e CPF 529.982.247-25")).toEqual([CNPJ, "52998224725"]);
    const s = "Emissão Ação";
    expect(dobrar(s)).toHaveLength(s.length);
    expect(dobrar(s)).toBe("emissao acao");
  });

  it("boleto em PDF: código exato + beneficiário pelo texto", () => {
    const { linha } = boleto("341", 2100, 98765, "4".repeat(25));
    const mascarada = `${linha.slice(0, 5)}.${linha.slice(5, 10)} ${linha.slice(10, 15)}.${linha.slice(15, 21)} ${linha.slice(21, 26)}.${linha.slice(26, 32)} ${linha[32]} ${linha.slice(33)}`;
    const texto = `Itaú 341-7 ${mascarada} Local de pagamento Pagável em qualquer banco Beneficiário Construtora Alfa Ltda CNPJ 11.222.333/0001-81 Agência/Código 1234/5 Vencimento 30/05/2027 Valor do documento 987,65 Nosso número 109/000123`;
    const l = lerTextoDeDocumento(texto, "texto", HOJE)!;
    expect(l.origem).toBe("boleto");
    expect(l.rotulo).toBe("Boleto (PDF)");
    expect(l.valor).toEqual({ valor: 987.65, confianca: "exato" });
    expect(l.vencimento?.confianca).toBe("exato");
    expect(l.emitente?.valor.nome).toBe("Construtora Alfa Ltda");
    expect(l.emitente?.confianca).toBe("texto");
    expect(l.documentosVistos).toEqual([CNPJ]);
    expect(l.notas.join(" ")).not.toMatch(/não traz o beneficiário/);
  });

  it("comprovante de PIX: pago na data lida", () => {
    const texto = `Comprovante de transferência PIX Valor R$ 1.500,00 Data da transação 03/12/2026 às 14:32 Para Maria Souza Projetos CPF 529.982.247-25 Instituição Banco X`;
    const l = lerTextoDeDocumento(texto, "ocr", HOJE)!;
    expect(l.origem).toBe("texto");
    expect(l.rotulo).toBe("Comprovante de pagamento (imagem)");
    expect(l.valor).toEqual({ valor: 1500, confianca: "ocr" });
    expect(l.pagamento?.valor).toBe("2026-12-03");
    expect(l.forma?.valor).toBe("PIX");
    expect(l.emitente?.valor.nome).toBe("Maria Souza Projetos");
    expect(l.documentosVistos).toEqual(["52998224725"]);
  });

  it("nota em PDF com a chave: chave exata, valor pelo rótulo", () => {
    const chaveMascarada = CHAVE_NFSE.replace(/(\d{4})(?=\d)/g, "$1 ");
    const texto = `DANFSe Nota Fiscal de Serviço eletrônica Número da NFS-e 123 Chave de Acesso ${chaveMascarada} Data e Hora da emissão 05/12/2024 09:00 Prestador de Serviço Projetos Elétricos SA CNPJ 11.222.333/0001-81 Valor do Serviço R$ 1.000,00`;
    const l = lerTextoDeDocumento(texto, "texto", HOJE)!;
    expect(l.chaveNfe?.valor).toBe(CHAVE_NFSE);
    expect(l.valor).toEqual({ valor: 1000, confianca: "texto" });
    expect(l.emissao?.valor).toBe("2024-12-05");
    expect(l.emitente?.valor).toEqual({ documento: CNPJ, nome: "Projetos Elétricos SA" });
  });

  it("acha o PIX no meio do texto e ignora sequência sem código", () => {
    expect(acharCodigo(`Pague com PIX: ${PIX} obrigado`)?.tipo).toBe("pix");
    expect(acharCodigo("Telefone 81 99999-0000 CEP 50000-000")).toBeNull();
  });

  it("agendamento não é pago; comprovante sem data rotulada não inventa o dia; zero depois do rótulo não é o valor", () => {
    const agendado = lerTextoDeDocumento("Comprovante de agendamento Data do agendamento 20/12/2026 Valor R$ 500,00", "texto", HOJE)!;
    expect(agendado.pagamento).toBeUndefined();
    const semData = lerTextoDeDocumento("Comprovante de pagamento Vencimento 10/12/2026 Valor pago R$ 80,00", "texto", HOJE)!;
    expect(semData.pagamento).toBeUndefined();
    const comData = lerTextoDeDocumento("Comprovante PIX Vencimento 10/12/2026 Data da transação 03/12/2026 Valor R$ 80,00", "texto", HOJE)!;
    expect(comData.pagamento?.valor).toBe("2026-12-03");
    const nota = lerTextoDeDocumento("Valor total das deduções R$ 0,00 Valor Total R$ 1.000,00", "texto", HOJE)!;
    expect(nota.valor?.valor).toBe(1000);
  });

  it("texto sem nada útil devolve null", () => {
    expect(lerTextoDeDocumento("Lorem ipsum dolor sit amet", "texto", HOJE)).toBeNull();
    expect(lerTextoDeDocumento("   ", "texto", HOJE)).toBeNull();
  });
});

// ---------------------------------------------------------------- colar e mesclar

describe("colar código", () => {
  it("reconhece cada formato pelo tamanho", () => {
    const { linha, barras } = boleto("104", 2050, 1000, "5".repeat(25));
    expect(lerTextoColado(linha, HOJE)).toMatchObject({ ok: true, leitura: { origem: "boleto" } });
    expect(lerTextoColado(barras, HOJE)).toMatchObject({ ok: true, leitura: { origem: "boleto" } });
    expect(lerTextoColado(CHAVE_NFE, HOJE)).toMatchObject({ ok: true, leitura: { origem: "chave_nfe" } });
    expect(lerTextoColado(CHAVE_NFSE, HOJE)).toMatchObject({ ok: true, leitura: { origem: "chave_nfse" } });
    expect(lerTextoColado(PIX, HOJE)).toMatchObject({ ok: true, leitura: { origem: "pix" } });
  });

  it("frase própria para DV errado e para o que não é código", () => {
    const { linha } = boleto("104", 2050, 1000, "5".repeat(25));
    expect(lerTextoColado(linha.slice(0, 46) + ((Number(linha[46]) + 1) % 10), HOJE)).toEqual({ ok: false, motivo: MOTIVO_DV_LINHA });
    expect(lerTextoColado("12345", HOJE).ok).toBe(false);
    expect(lerTextoColado("", HOJE).ok).toBe(false);
  });
});

describe("mesclar leituras", () => {
  it("nota + boleto: confiança maior vence e as notas de falta somem", () => {
    const nota = lerXmlNota(NFSE_NACIONAL_XML);
    const { barras } = boleto("341", 2100, 100000, "6".repeat(25));
    const bol = lerBarrasBoleto(barras, HOJE, "linha");
    const m = mesclarLeituras([nota, bol])!;
    expect(m.origem).toBe("nfse_xml");
    expect(m.rotulo).toBe("NFS-e nacional (XML) + Boleto (linha digitável)");
    expect(m.valor?.valor).toBe(1000);
    expect(m.vencimento?.valor).toBe(bol.vencimento?.valor);
    expect(m.retencoes?.valor.iss).toBe(50);
    expect(m.notas.join(" ")).not.toMatch(/vencimento não vem/);
    expect(m.notas.join(" ")).not.toMatch(/não traz o beneficiário/);
  });

  it("texto + exato: o exato vence", () => {
    const a = lerTextoDeDocumento("Valor total R$ 999,00 Vencimento 10/01/2027", "ocr", HOJE)!;
    const { barras } = boleto("001", 2100, 99000, "7".repeat(25));
    const b = lerBarrasBoleto(barras, HOJE, "barras");
    const m = mesclarLeituras([a, b])!;
    expect(m.valor).toEqual({ valor: 990, confianca: "exato" });
    expect(mesclarLeituras([])).toBeNull();
  });
});
