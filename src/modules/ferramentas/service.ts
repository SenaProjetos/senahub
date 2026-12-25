/**
 * Orquestra cálculos, snapshots e montagem de memória de cálculo.
 * Sem dependências de Next/HTTP — reutilizável por actions, jobs e rotas de export.
 */

import { converter, entradaSchema as unitConvertSchema, UNIDADES, type Dimensao } from "./calc/unit-convert";
import {
  calcular as calcularSecao,
  entradaSchema as secaoSchema,
  type EntradaSecao,
} from "./calc/section-properties";
import {
  calcular as calcularViga,
  entradaSchema as vigaSchema,
  type EntradaFlexao,
} from "./calc/concrete-beam-flexure";
import { calcularCisalhamento } from "./calc/concrete-beam-shear";
import { calcularFlecha } from "./calc/concrete-beam-deflection";
import { selecionarBarras } from "./calc/bitolas";
import { calcular as calcularAncoragem, entradaSchema as ancoragemSchema } from "./calc/rebar-anchorage";
import { calcular as calcularResumoAco, entradaSchema as resumoAcoSchema } from "./calc/steel-summary";
import { calcular as calcularEstaca, entradaSchema as estacaSchema, SOLOS as SOLOS_ESTACA, ESTACAS } from "./calc/pile-spt";
import { calcular as calcularDescida, entradaSchema as descidaSchema } from "./calc/load-descent";
import { calcular as calcularCombos, entradaSchema as combosSchema, TIPOS_VARIAVEL } from "./calc/action-combos";
import { calcular as calcularPilar, entradaSchema as pilarSchema } from "./calc/concrete-column";
import { calcular as calcularLaje, entradaSchema as lajeSchema, CASOS as CASOS_LAJE } from "./calc/slab-bares";
import { calcular as calcularEscada, entradaSchema as escadaSchema, VINCULACOES } from "./calc/stair";
import { calcular as calcularPuncao, entradaSchema as puncaoSchema, POSICOES } from "./calc/punching";
import { calcular as calcularSapata, entradaSchema as sapataSchema } from "./calc/footing";
import { calcular as calcularSapataExc, entradaSchema as sapataExcSchema } from "./calc/eccentric-footing";
import { calcular as calcularSapataSpt, entradaSchema as sapataSptSchema } from "./calc/sapata-spt";
import { calcular as calcularRecalque, entradaSchema as recalqueSchema } from "./calc/recalque-fundacao";
import { SOLOS as SOLOS_SPT } from "./calc/spt-shared";
import {
  calcular as calcularReservatorio,
  entradaSchema as reservatorioSchema,
  OCUPACOES,
  SISTEMAS as SISTEMAS_RESERVATORIO,
} from "./calc/reservoir";
import {
  calcular as calcularDemanda,
  entradaSchema as demandaSchema,
  ISOLACOES,
  LIGACOES,
} from "./calc/electrical-demand";
import {
  calcular as calcularRecalqueBomba,
  entradaSchema as recalqueBombaSchema,
  ORIGENS_CONSUMO,
} from "./calc/pump-recalque";
import {
  calcular as calcularPiscinaBomba,
  entradaSchema as piscinaBombaSchema,
  FORMAS as FORMAS_PISCINA,
  USOS as USOS_PISCINA,
} from "./calc/pool-pump";
import {
  calcular as calcularInfiltracao,
  entradaSchema as infiltracaoSchema,
  CONTRIBUICOES,
  ORIGENS_CI,
} from "./calc/soil-infiltration";
import type { DimensionamentoMotor, TrechoResultado } from "./calc/hidraulica";
import { calcularEdificio, type EntradaEdificio, type ResultadoEdificio } from "./calc/vento/edificio";
import { entradaFerramentaSchema as ventoSchema } from "./calc/vento/entrada";
import { esforcosAcumulados } from "./calc/vento/esforcos";
import { calcularArco } from "./calc/vento/estruturas/arco/calcular";
import { entradaArcoSchema } from "./calc/vento/estruturas/arco/entrada-schema";
import { memoriaArco } from "./calc/vento/estruturas/arco/memoria";
import { ROTULO_CONDICAO } from "./calc/vento/estruturas/arco/rotulos";
import { calcularCoberturaIsolada } from "./calc/vento/estruturas/cobertura-isolada/calcular";
import { entradaCoberturaSchema } from "./calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { memoriaCoberturaIsolada } from "./calc/vento/estruturas/cobertura-isolada/memoria";
import { TABELA_METODO_1 } from "./calc/vento/estruturas/cobertura-isolada/rotulos";
import { leiturasDaCobertura } from "./calc/vento/estruturas/cobertura-isolada/leituras";
import { calcularGalpao } from "./calc/vento/estruturas/galpao/calcular";
import { entradaGalpaoSchema } from "./calc/vento/estruturas/galpao/entrada-schema";
import { leiturasDoGalpao } from "./calc/vento/estruturas/galpao/leituras";
import { memoriaGalpao } from "./calc/vento/estruturas/galpao/memoria";
import { qEstruturaDoCaso } from "./vento-galpao-tela";
import { memoriaEdificio, memoriaPressao } from "./calc/vento/memoria";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { calcularPressao, type EntradaPressao } from "./calc/vento/pressao";
import { DIRECOES } from "./calc/vento/tipos";
import { exigirLeiturasAprovadas, MemoriaBloqueadaError } from "./export-util";
import { getFerramenta, situacaoValidacao } from "./registry";

/** Largura da alma (bw) usada no cisalhamento: b (retangular) ou bw (T). */
function larguraAlma(secao: EntradaFlexao["secao"]): number {
  return secao.forma === "retangular" ? secao.b : secao.bw;
}

/** Flecha do E01 (quando vão e momento de serviço informados). Usa As efetiva (barras ø16). */
function flechaE01(e: EntradaFlexao, As: number, AsLinha: number) {
  if (e.vao == null || e.mServ == null) return null;
  const asEf = selecionarBarras(As, 16).asEf;
  const asLinhaEf = AsLinha > 0 ? selecionarBarras(AsLinha, 16).asEf : 0;
  return calcularFlecha({
    secao: e.secao,
    d: e.d,
    dLinha: e.dLinha,
    fck: e.fck,
    As: asEf,
    AsLinha: asLinhaEf,
    vao: e.vao * 100, // m → cm
    mServ: e.mServ,
  });
}
import { montarMemoriaBase, fmtFixo, fmtNum, type MemoriaDoc, type MemoriaIdentificacao } from "./memoria";
import { svgTensaoSolo } from "./memoria/diagramas/tensao-solo";
import { svgRecalqueFatias } from "./memoria/diagramas/recalque-fatias";
import type { ResultadoBase, SnapshotCalculo } from "./types";

/** Calcula o resultado para a ferramenta informada e retorna ResultadoBase (painel). */
export function calcular(ferramenta: string, entradas: Record<string, unknown>): ResultadoBase {
  switch (ferramenta) {
    case "conversor-unidades": {
      const r = converter(unitConvertSchema.parse(entradas));
      return { campos: { valor: r.valor, de: r.de, para: r.para, fator: r.fator } };
    }
    case "propriedades-secao": {
      const r = calcularSecao(secaoSchema.parse(entradas));
      return {
        campos: {
          A: fmtNum(r.A, 2),
          Ix: fmtNum(r.Ix, 1),
          Iy: fmtNum(r.Iy, 1),
          Wx_sup: fmtNum(r.Wx_sup, 1),
          Wx_inf: fmtNum(r.Wx_inf, 1),
          ix: fmtNum(r.ix, 3),
          iy: fmtNum(r.iy, 3),
        },
      };
    }
    case "viga-concreto": {
      const e = vigaSchema.parse(entradas);
      const r = calcularViga(e);
      const campos: Record<string, string | number> = {
        As: fmtNum(r.As, 2),
        "As'": fmtNum(r.AsLinha, 2),
        "x/d": fmtNum(r.xd, 3),
        dominio: r.dominio,
        As_min: fmtNum(r.AsMin, 2),
        situacao: r.situacao,
      };
      const alertas = [...r.alertas];
      if (e.Vk != null) {
        const c = calcularCisalhamento({ bw: larguraAlma(e.secao), d: e.d, fck: e.fck, Vk: e.Vk, gamaF: e.gamaF });
        campos["Asw/s"] = fmtNum(c.aswSadotar, 2);
        campos["s_max"] = fmtNum(c.sMax, 1);
        alertas.push(...c.alertas);
      }
      const f = flechaE01(e, r.As, r.AsLinha);
      if (f) {
        campos["flecha"] = fmtNum(f.flechaTotal, 2);
        campos["L/250"] = fmtNum(f.limite, 2);
        alertas.push(...f.alertas);
      }
      return { campos, alertas };
    }
    case "ancoragem": {
      const r = calcularAncoragem(ancoragemSchema.parse(entradas));
      return {
        campos: {
          fbd: fmtNum(r.fbd, 3),
          lb: fmtNum(r.lb, 1),
          "lb,nec": fmtNum(r.lbNec, 1),
          "lb,mín": fmtNum(r.lbMin, 1),
          l0t: fmtNum(r.l0t, 1),
        },
      };
    }
    case "resumo-aco": {
      const r = calcularResumoAco(resumoAcoSchema.parse(entradas));
      return {
        campos: {
          peso_total: fmtNum(r.pesoTotalKg, 1),
          com_perda: fmtNum(r.pesoComPerdaKg, 1),
          bitolas: r.porBitola.length,
        },
      };
    }
    case "estaca-spt": {
      const r = calcularEstaca(estacaSchema.parse(entradas));
      return {
        campos: {
          "Radm (Aoki)": fmtNum(r.aoki.radm, 0),
          "Radm (Décourt)": fmtNum(r.decourt.radm, 0),
          L: fmtNum(r.comprimento, 1),
        },
      };
    }
    case "sapata-spt": {
      const r = calcularSapataSpt(sapataSptSchema.parse(entradas));
      return {
        campos: {
          "σadm (kPa)": fmtNum(r.sigmaAdmKpa, 0),
          "B (cm)": r.ladoCm,
          "bulbo (m)": fmtNum(r.bulboM, 1),
          bulbo: r.bulboOk ? "ok" : "revisar",
        },
      };
    }
    case "recalque-fundacao": {
      const r = calcularRecalque(recalqueSchema.parse(entradas));
      switch (r.modo) {
        case "elastico":
          return {
            campos: {
              "ρ (mm)": fmtNum(r.recalqueMm, 2),
              rigidez: r.rigida ? "rígida" : "flexível",
              Iw: fmtNum(r.iw, 3),
              "q (kPa)": fmtNum(r.qKpa, 0),
            },
            alertas: r.alertas,
          };
        case "fatias":
          return {
            campos: {
              "ρ (mm)": fmtNum(r.recalqueMm, 2),
              fatias: r.fatias.length,
              "q (kPa)": fmtNum(r.qKpa, 0),
            },
            alertas: r.alertas,
          };
        case "adensamento":
          return {
            campos: {
              "ρ (cm)": fmtNum(r.rhoRealCm, 2),
              "t100 (anos)": fmtNum(r.t100Anos, 1),
              "ρ(t) (cm)": fmtNum(r.rhoTdiasCm, 2),
            },
            alertas: r.alertas,
          };
        case "secundaria":
          return {
            campos: {
              "ρtotal (cm)": fmtNum(r.rhoTotalCm, 2),
              "ρs (cm)": fmtNum(r.rhoSecundariaCm, 2),
              aceitável: r.aceitavel ? "sim" : "não",
            },
            alertas: r.alertas,
          };
      }
      break;
    }
    case "descida-cargas": {
      const r = calcularDescida(descidaSchema.parse(entradas));
      return {
        campos: {
          "N base": fmtNum(r.nTotal, 1),
          Permanente: fmtNum(r.ngTotal, 1),
          Acidental: fmtNum(r.nqReduzido, 1),
          pavimentos: r.niveis.length,
        },
      };
    }
    case "reservatorios": {
      const r = calcularReservatorio(reservatorioSchema.parse(entradas));
      const campos: Record<string, string | number> = {
        "Consumo diário (L)": fmtNum(r.consumoDiarioL, 0),
        "Reserva de consumo (L)": fmtNum(r.volumeReservaL, 0),
      };
      if (r.inferior) campos["Inferior (L)"] = fmtNum(r.inferior.totalL, 0);
      if (r.superior) campos["Superior (L)"] = fmtNum(r.superior.totalL, 0);
      if (r.rtiL > 0) campos["RTI (L)"] = fmtNum(r.rtiL, 0);
      campos["Total (L)"] = fmtNum(r.totalL, 0);
      return { campos, alertas: r.alertas };
    }
    case "corrente-demanda": {
      const r = calcularDemanda(demandaSchema.parse(entradas));
      return {
        campos: {
          "Instalada (kW)": fmtNum(r.pInstaladaW / 1000, 2),
          "Demandada (kW)": fmtNum(r.pDemandadaW / 1000, 2),
          "Demandada (kVA)": fmtNum(r.sDemandadaVA / 1000, 2),
          "Corrente total (A)": fmtNum(r.correnteTotalA, 1),
          FCT: fmtNum(r.fct, 2),
          FCA: fmtNum(r.fca, 2),
        },
        alertas: r.alertas,
      };
    }
    case "bomba-recalque": {
      const r = calcularRecalqueBomba(recalqueBombaSchema.parse(entradas));
      return {
        campos: {
          "Vazão (m³/h)": fmtNum(r.vazaoM3h, 2),
          Recalque: `DN${r.recalque.dn}`,
          Sucção: `DN${r.succao.dn}`,
          "Hm (mca)": fmtNum(r.alturaManometricaM, 2),
          "Potência (cv)": fmtNum(r.motor.potenciaCv, 2),
          "Motor (cv)": r.motor.motorCv != null ? fmtNum(r.motor.motorCv, 2) : "—",
        },
        alertas: r.alertas,
      };
    }
    case "bomba-piscina": {
      const r = calcularPiscinaBomba(piscinaBombaSchema.parse(entradas));
      return {
        campos: {
          "Volume (m³)": fmtNum(r.volumeM3, 1),
          "Vazão (m³/h)": fmtNum(r.vazaoM3h, 2),
          Sucção: `DN${r.succao.dn}`,
          Retorno: `DN${r.retorno.dn}`,
          "Hm (mca)": fmtNum(r.alturaManometricaM, 2),
          "Potência (cv)": fmtNum(r.motor.potenciaCv, 2),
          "Motor (cv)": r.motor.motorCv != null ? fmtNum(r.motor.motorCv, 2) : "—",
        },
        alertas: r.alertas,
      };
    }
    case "esgoto-infiltracao": {
      const r = calcularInfiltracao(infiltracaoSchema.parse(entradas));
      const campos: Record<string, string | number> = {
        "Volume (L/dia)": fmtNum(r.volumeDiarioL, 0),
        "Ci adotado (L/m²·dia)": fmtNum(r.ciAdotado, 1),
        "Área necessária (m²)": fmtNum(r.areaNecessariaM2, 1),
        "Profundidade útil (m)": fmtNum(r.profundidadeUtilM, 2),
        "Profundidade do fundo (m)": fmtNum(r.profundidadeFundoM, 2),
      };
      if (r.limite) campos["Lençol"] = r.limite.cabe ? "respeitado" : "não respeitado";
      return { campos, alertas: r.alertas };
    }
    case "combinacoes-acoes": {
      const r = calcularCombos(combosSchema.parse(entradas));
      return {
        campos: {
          "Fd,ELU normal": fmtNum(r.elu.normal.governante.fd, 1),
          "Fd,ELS rara": fmtNum(r.els.rara.governante.fd, 1),
          "Fd,ELS q.perm.": fmtNum(r.els.quasePermanente.fd, 1),
        },
      };
    }
    case "pilar-concreto": {
      const r = calcularPilar(pilarSchema.parse(entradas));
      return {
        campos: {
          As: fmtNum(r.As, 2),
          "taxa (%)": fmtNum(r.taxaGeom, 2),
          arranjo: `${r.nBarras}ø${r.phi}`,
          interação: fmtNum(r.interacao, 2),
          situação: r.situacao,
        },
        alertas: r.alertas,
      };
    }
    case "laje-macica": {
      const r = calcularLaje(lajeSchema.parse(entradas));
      const campos: Record<string, string | number> = { λ: fmtNum(r.lambda, 2) };
      for (const m of r.momentos) campos[`As ${m.simbolo}`] = fmtNum(m.as, 2);
      campos["flecha"] = fmtNum(r.flechaTotal, 2);
      campos["L/250"] = fmtNum(r.flechaLimite, 2);
      return { campos, alertas: r.alertas };
    }
    case "escada": {
      const r = calcularEscada(escadaSchema.parse(entradas));
      return {
        campos: {
          "M vão": fmtNum(r.mVaoMax, 2),
          "M apoio": fmtNum(r.mApoioMax, 2),
          "As vão": fmtNum(r.asVao, 2),
          "As apoio": fmtNum(r.asApoio, 2),
          flecha: fmtNum(r.flechaTotal, 2),
        },
        alertas: r.alertas,
      };
    }
    case "puncao": {
      const r = calcularPuncao(puncaoSchema.parse(entradas));
      const campos: Record<string, string | number> = {
        β: fmtNum(r.beta, 3),
        "τSd,C": fmtNum(r.tauSd0, 2),
        "τRd2": fmtNum(r.tauRd2, 2),
        "τSd,C'": fmtNum(r.tauSd1, 2),
        "τRd1": fmtNum(r.tauRd1, 2),
        situação: r.situacao,
      };
      if (r.precisaArmadura) campos["Asw/perím."] = fmtNum(r.asw, 2);
      return { campos, alertas: r.alertas };
    }
    case "sapata-isolada": {
      const r = calcularSapata(sapataSchema.parse(entradas));
      return {
        campos: {
          base: `${r.a}×${r.b} cm`,
          "σ solo": fmtNum(r.sigmaSolo, 0),
          método: r.metodo === "bielas" ? "rígida" : "flexível",
          "As(a)": fmtNum(r.asAporM, 2),
          "As(b)": fmtNum(r.asBporM, 2),
          situação: r.situacao,
        },
        alertas: r.alertas,
      };
    }
    case "sapata-excentrica": {
      const r = calcularSapataExc(sapataExcSchema.parse(entradas));
      if (r.modo === "isolada") {
        return {
          campos: {
            e: fmtNum(r.e, 1),
            "a/6": fmtNum(r.emax, 1),
            "σmax": fmtNum(r.sigmaMax, 0),
            "σmin": fmtNum(r.sigmaMin, 0),
            descola: r.descola ? "sim" : "não",
            "As(a)": fmtNum(r.asA, 2),
          },
          alertas: r.alertas,
        };
      }
      return {
        campos: {
          R1: fmtNum(r.r1, 0),
          R2: fmtNum(r.r2, 0),
          "M viga": fmtNum(r.mViga, 0),
          "As viga": fmtNum(r.asViga, 2),
          situação: r.situacao,
        },
        alertas: r.alertas,
      };
    }
    case "vento-nbr6123-2023":
      return resultadoVento(entradas);
    case "vento-galpao-nbr6123-2023":
      return resultadoVentoGalpao(entradas);
    case "vento-cobertura-isolada-nbr6123-2023":
      return resultadoVentoCobertura(entradas);
    case "vento-arco-nbr6123-2023":
      return resultadoVentoArco(entradas);
    default:
      throw new Error(`Ferramenta desconhecida: "${ferramenta}"`);
  }
}

/** Entrada do vento já validada, separada pelo modo (lança ZodError com a frase para o engenheiro). */
export function entradaVento(
  entradas: Record<string, unknown>,
): { modo: "pressao"; e: EntradaPressao } | { modo: "edificio"; e: EntradaEdificio } {
  const v = ventoSchema.parse(entradas);
  if (v.modo === "pressao") {
    const { modo, ...e } = v;
    return { modo, e };
  }
  const { modo, ...e } = v;
  return { modo, e };
}

/** Edifício do vento calculado (rota do Excel: aba de forças). Nulo no modo pressão. */
export function edificioVento(entradas: Record<string, unknown>): { e: EntradaEdificio; r: ResultadoEdificio } | null {
  const v = entradaVento(entradas);
  return v.modo === "edificio" ? { e: v.e, r: calcularEdificio(v.e) } : null;
}

function resultadoVento(entradas: Record<string, unknown>): ResultadoBase {
  const v = entradaVento(entradas);
  if (v.modo === "pressao") {
    const r = calcularPressao(v.e);
    const campos: Record<string, string | number> = {
      S1: fmtNum(r.s1, 3),
      S2: fmtNum(r.s2, 3),
      S3: fmtNum(r.s3, 2),
      "Vk (m/s)": fmtNum(r.vk, 2),
      "q (N/m²)": fmtNum(r.q, 1),
    };
    if (r.forca) campos["F (kN)"] = fmtNum(r.forca.f, 2);
    return { campos, alertas: r.pendencias.map((p) => p.mensagem) };
  }
  const r = calcularEdificio(v.e);
  const campos: Record<string, string | number> = { "h (m)": fmtNum(r.h, 2), "T1 (s)": fmtNum(r.t1, 2), S3: fmtNum(r.s3, 2) };
  for (const d of DIRECOES) {
    const linhas = r.porDirecao[d];
    campos[`Cortante na base ${d}° (kN)`] = linhas ? fmtNum(esforcosAcumulados(linhas).at(-1)!.cortante, 1) : "—";
  }
  return { campos, alertas: [...r.pendencias.map((p) => p.mensagem), ...r.avisos] };
}

/**
 * Memória do vento: a do edifício ou a da pressão. Com pendência não sai (spec 5.6: exportar exige zero pendências);
 * a recusa diz quais são.
 */
function memoriaVento(entradas: Record<string, unknown>, base: BaseArgs, aviso: string): MemoriaDoc {
  const v = entradaVento(entradas);
  const baseVento = {
    ferramenta: base.ferramenta,
    titulo: base.titulo,
    geradoEm: base.geradoEm ?? new Date().toISOString(),
    autor: base.autor,
    projeto: base.projeto,
    identificacao: base.identificacao,
  };
  let doc: MemoriaDoc;
  if (v.modo === "pressao") {
    const pendencias = calcularPressao(v.e).pendencias;
    if (pendencias.length > 0) throw new MemoriaBloqueadaError(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${pendencias.map((p) => p.mensagem).join(" ")}`);
    doc = memoriaPressao(v.e, baseVento);
  } else {
    const r = calcularEdificio(v.e);
    if (r.pendencias.length > 0) throw new MemoriaBloqueadaError(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${r.pendencias.map((p) => p.mensagem).join(" ")}`);
    doc = memoriaEdificio(v.e, r, { origem: {}, confirmacoes: [] }, baseVento);
  }
  // A memória do vento tem o próprio subtítulo; a marca de "em validação" e a de "refeito" vão junto dele.
  return aviso ? { ...doc, subtitulo: `${doc.subtitulo ?? ""}${aviso}` } : doc;
}

/** kN/m² com três casas; vários valores (S1 diferente por direção) saem como faixa "menor a maior". */
function faixaKnM2(valoresNm2: number[]): string {
  if (valoresNm2.length === 0) return "—";
  const min = fmtFixo(Math.min(...valoresNm2) / 1000, 3);
  const max = fmtFixo(Math.max(...valoresNm2) / 1000, 3);
  return min === max ? min : `${min} a ${max}`;
}

/**
 * Resultado do galpão para o painel e o snapshot: o q da estrutura (o da cobertura, em H), o da vedação (classe A em H)
 * e o número de casos de carga. Pendências e avisos vão como alertas.
 */
function resultadoVentoGalpao(entradas: Record<string, unknown>): ResultadoBase {
  const r = calcularGalpao(entradaGalpaoSchema.parse(entradas));
  const qCobertura = r.casos.map(qEstruturaDoCaso).filter((q): q is number => q !== null);
  const qVedacao = r.qVedacao ? DIRECOES.map((d) => r.qVedacao![d].q) : [];
  return {
    campos: {
      "q estrutura (kN/m²)": faixaKnM2(qCobertura),
      "q vedação (kN/m²)": faixaKnM2(qVedacao),
      "Casos de carga": r.casos.length,
    },
    alertas: [...r.pendencias.map((p) => p.mensagem), ...r.avisos],
  };
}

/** Memória do galpão. Com pendência (também a das leituras) não sai, com a mesma frase do DXF (`dxf/index.ts`). */
function memoriaVentoGalpao(entradas: Record<string, unknown>, base: BaseArgs, aviso: string): MemoriaDoc {
  const e = entradaGalpaoSchema.parse(entradas);
  const r = calcularGalpao(e);
  const leituras = exigirLeiturasAprovadas(entradas, r.pendencias, leiturasDoGalpao(e));
  const doc = memoriaGalpao(e, r, { origem: {}, confirmacoes: [], leituras }, {
    ferramenta: base.ferramenta,
    titulo: base.titulo,
    geradoEm: base.geradoEm ?? new Date().toISOString(),
    autor: base.autor,
    projeto: base.projeto,
    identificacao: base.identificacao,
  });
  return aviso ? { ...doc, subtitulo: `${doc.subtitulo ?? ""}${aviso}` } : doc;
}

/** Nome curto do método no painel e no snapshot. */
const ROTULO_METODO_COBERTURA = {
  uma_agua: `${TABELA_METODO_1.uma_agua} (cobertura isolada)`,
  duas_aguas: `${TABELA_METODO_1.duas_aguas} (cobertura isolada)`,
} as const;

/**
 * Resultado da cobertura isolada para o painel e o snapshot: o método, o q da estrutura e o da vedação (em H) e o número de
 * casos de carga do método. Pendências e avisos vão como alertas.
 */
function resultadoVentoCobertura(entradas: Record<string, unknown>): ResultadoBase {
  const e = entradaCoberturaSchema.parse(entradas);
  const r = calcularCoberturaIsolada(e);
  const casos = r.tabelas?.casos.length ?? r.galpao?.casos.length ?? 0;
  return {
    campos: {
      Método: r.metodo.tipo === "tabelas" ? ROTULO_METODO_COBERTURA[e.cobertura] : "Edificação fechada com cpi de obstrução",
      "q estrutura (kN/m²)": faixaKnM2(r.q ? DIRECOES.map((d) => r.q![d].estrutura.q) : []),
      "q vedação (kN/m²)": faixaKnM2(r.q ? DIRECOES.map((d) => r.q![d].vedacao.q) : []),
      "Casos de carga": casos,
    },
    alertas: [...r.pendencias.map((p) => p.mensagem), ...r.avisos],
  };
}

/** Memória da cobertura isolada. Com pendência (também a das leituras) não sai, com a mesma frase do DXF (`dxf/index.ts`). */
function memoriaVentoCobertura(entradas: Record<string, unknown>, base: BaseArgs, aviso: string): MemoriaDoc {
  const e = entradaCoberturaSchema.parse(entradas);
  const r = calcularCoberturaIsolada(e);
  const leituras = exigirLeiturasAprovadas(entradas, r.pendencias, leiturasDaCobertura(e));
  const doc = memoriaCoberturaIsolada(e, r, { origem: {}, confirmacoes: [], leituras }, {
    ferramenta: base.ferramenta,
    titulo: base.titulo,
    geradoEm: base.geradoEm ?? new Date().toISOString(),
    autor: base.autor,
    projeto: base.projeto,
    identificacao: base.identificacao,
  });
  return aviso ? { ...doc, subtitulo: `${doc.subtitulo ?? ""}${aviso}` } : doc;
}

/**
 * Resultado do arco para o painel e o snapshot: a condição, o q da estrutura e o da vedação (no topo, z = h + f) e o número
 * de casos de carga. Pendências e avisos vão como alertas.
 */
function resultadoVentoArco(entradas: Record<string, unknown>): ResultadoBase {
  const e = entradaArcoSchema.parse(entradas);
  const r = calcularArco(e);
  const condicao = ROTULO_CONDICAO[e.condicao];
  return {
    campos: {
      Condição: condicao.charAt(0).toUpperCase() + condicao.slice(1),
      "q estrutura (kN/m²)": faixaKnM2(r.q ? DIRECOES.map((d) => r.q![d].estrutura.q) : []),
      "q vedação (kN/m²)": faixaKnM2(r.q ? DIRECOES.map((d) => r.q![d].vedacao.q) : []),
      "Casos de carga": r.casos.length,
    },
    alertas: [...r.pendencias.map((p) => p.mensagem), ...r.avisos],
  };
}

/** Memória do arco. Com pendência (também a das leituras) não sai, com a mesma frase do DXF (`dxf/index.ts`). */
function memoriaVentoArco(entradas: Record<string, unknown>, base: BaseArgs, aviso: string): MemoriaDoc {
  const e = entradaArcoSchema.parse(entradas);
  const r = calcularArco(e);
  const leituras = exigirLeiturasAprovadas(entradas, r.pendencias, r.leituras);
  const doc = memoriaArco(e, r, { origem: {}, confirmacoes: [], leituras }, {
    ferramenta: base.ferramenta,
    titulo: base.titulo,
    geradoEm: base.geradoEm ?? new Date().toISOString(),
    autor: base.autor,
    projeto: base.projeto,
    identificacao: base.identificacao,
  });
  return aviso ? { ...doc, subtitulo: `${doc.subtitulo ?? ""}${aviso}` } : doc;
}

/** Monta o snapshot pronto para persistir em CalculoFerramenta. */
export function snapshotParaSalvar(
  ferramenta: string,
  titulo: string,
  norma: string | undefined,
  versaoCalc: number,
  entradas: Record<string, unknown>,
  resultado: ResultadoBase,
): SnapshotCalculo {
  return {
    ferramenta,
    titulo,
    norma,
    versaoCalc,
    entradasJson: entradas,
    resultadoJson: resultado,
  };
}

type MemoriaOpts = {
  titulo: string;
  autor?: string;
  projeto?: string;
  geradoEm?: string;
  /** Cabeçalho técnico (obra/ART/CREA). Preenchido pela camada que chama (UI/action). */
  identificacao?: MemoriaIdentificacao;
  /** Versão do motor com que o cálculo SALVO foi feito. Diferente da atual, a memória avisa que refez a conta. */
  versaoCalcSalva?: number;
};

/**
 * Monta a memória de cálculo (MemoriaDoc) re-rodando o engine a partir das entradas.
 * É a fonte única dos renderers PDF/Word/Excel.
 */
export function montarMemoria(
  ferramenta: string,
  entradas: Record<string, unknown>,
  opts: MemoriaOpts,
): MemoriaDoc {
  const meta = getFerramenta(ferramenta);
  // Calculadora ainda sem validação do engenheiro: a memória sai marcada, nunca como documento final.
  const emValidacao = meta ? situacaoValidacao(meta) === "em_validacao" : false;
  // A memória sempre roda o motor ATUAL: um cálculo salvo numa versão anterior pode sair com outros números — dito
  // no cabeçalho, nunca em silêncio (registry: resultados antigos não são reinterpretados sem aviso).
  const versaoAtual = meta?.versaoCalc ?? 1;
  const refeito =
    opts.versaoCalcSalva !== undefined && opts.versaoCalcSalva !== versaoAtual
      ? ` — calculado na versão ${opts.versaoCalcSalva}, refeito na versão ${versaoAtual} do cálculo`
      : "";
  const base = {
    ferramenta,
    titulo: opts.titulo,
    subtitulo: `${emValidacao ? `${meta?.nome} — EM VALIDAÇÃO, não usar em projeto` : (meta?.nome ?? "")}${refeito}` || undefined,
    norma: meta?.norma,
    autor: opts.autor,
    projeto: opts.projeto,
    geradoEm: opts.geradoEm,
    identificacao: opts.identificacao,
  };

  switch (ferramenta) {
    case "conversor-unidades":
      return memoriaConversorUnidades(entradas, base);
    case "propriedades-secao":
      return memoriaPropriedadesSecao(entradas, base);
    case "viga-concreto":
      return memoriaVigaConcreto(entradas, base);
    case "ancoragem":
      return memoriaAncoragem(entradas, base);
    case "resumo-aco":
      return memoriaResumoAco(entradas, base);
    case "estaca-spt":
      return memoriaEstacaSpt(entradas, base);
    case "sapata-spt":
      return memoriaSapataSpt(entradas, base);
    case "recalque-fundacao":
      return memoriaRecalqueFundacao(entradas, base);
    case "descida-cargas":
      return memoriaDescidaCargas(entradas, base);
    case "reservatorios":
      return memoriaReservatorios(entradas, base);
    case "corrente-demanda":
      return memoriaCorrenteDemanda(entradas, base);
    case "bomba-recalque":
      return memoriaBombaRecalque(entradas, base);
    case "bomba-piscina":
      return memoriaBombaPiscina(entradas, base);
    case "esgoto-infiltracao":
      return memoriaEsgotoInfiltracao(entradas, base);
    case "combinacoes-acoes":
      return memoriaCombinacoesAcoes(entradas, base);
    case "pilar-concreto":
      return memoriaPilarConcreto(entradas, base);
    case "laje-macica":
      return memoriaLajeMacica(entradas, base);
    case "escada":
      return memoriaEscada(entradas, base);
    case "puncao":
      return memoriaPuncao(entradas, base);
    case "sapata-isolada":
      return memoriaSapataIsolada(entradas, base);
    case "sapata-excentrica":
      return memoriaSapataExcentrica(entradas, base);
    case "vento-nbr6123-2023":
      return memoriaVento(entradas, base, `${emValidacao ? " — EM VALIDAÇÃO, não usar em projeto" : ""}${refeito}`);
    case "vento-galpao-nbr6123-2023":
      return memoriaVentoGalpao(entradas, base, `${emValidacao ? " — EM VALIDAÇÃO, não usar em projeto" : ""}${refeito}`);
    case "vento-cobertura-isolada-nbr6123-2023":
      return memoriaVentoCobertura(entradas, base, `${emValidacao ? " — EM VALIDAÇÃO, não usar em projeto" : ""}${refeito}`);
    case "vento-arco-nbr6123-2023":
      return memoriaVentoArco(entradas, base, `${emValidacao ? " — EM VALIDAÇÃO, não usar em projeto" : ""}${refeito}`);
    default:
      throw new Error(`Ferramenta sem memória: "${ferramenta}"`);
  }
}

type BaseArgs = Omit<Parameters<typeof montarMemoriaBase>[0], "secoes">;

function labelUnidade(dimensao: Dimensao, chave: string): string {
  return UNIDADES[dimensao]?.[chave]?.label ?? chave;
}

function memoriaConversorUnidades(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = unitConvertSchema.parse(entradas);
  const r = converter(e);
  const uDe = labelUnidade(e.dimensao, e.de);
  const uPara = labelUnidade(e.dimensao, e.para);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Conversão",
        valores: [
          { descricao: "Grandeza", valor: e.dimensao },
          { descricao: "Valor de entrada", valor: fmtNum(e.valor, 6), unidade: uDe },
          { descricao: "Fator de conversão", simbolo: "k", valor: fmtNum(r.fator, 8), formula: `1 ${uDe} = k ${uPara}` },
          { descricao: "Resultado", valor: fmtNum(r.valor, 6), unidade: uPara, formula: `${fmtNum(e.valor, 6)} × ${fmtNum(r.fator, 8)}` },
        ],
      },
    ],
  });
}

function descricaoSecao(e: EntradaSecao): { colunas: string[]; linhas: (string | number)[][] } {
  switch (e.tipo) {
    case "retangular":
      return { colunas: ["Tipo", "b (cm)", "h (cm)"], linhas: [["Retangular", e.b, e.h]] };
    case "circular":
      return { colunas: ["Tipo", "d (cm)"], linhas: [["Circular", e.d]] };
    case "T":
      return {
        colunas: ["Tipo", "bf (cm)", "hf (cm)", "bw (cm)", "hw (cm)"],
        linhas: [["T", e.bf, e.hf, e.bw, e.hw]],
      };
    case "poligonal":
      return {
        colunas: ["Vértice", "x (cm)", "y (cm)"],
        linhas: e.pontos.map((p, i) => [i + 1, p.x, p.y]),
      };
  }
}

function memoriaPropriedadesSecao(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = secaoSchema.parse(entradas);
  const r = calcularSecao(e);
  const desc = descricaoSecao(e);

  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [{ titulo: "Geometria da seção", colunas: desc.colunas, linhas: desc.linhas }],
      },
      {
        titulo: "Propriedades geométricas",
        valores: [
          { simbolo: "A", descricao: "Área", valor: fmtNum(r.A, 2), unidade: "cm²" },
          { simbolo: "y_cg", descricao: "Centroide (y)", valor: fmtNum(r.centroide.y, 3), unidade: "cm" },
          { simbolo: "I_x", descricao: "Momento de inércia (x)", valor: fmtNum(r.Ix, 1), unidade: "cm⁴" },
          { simbolo: "I_y", descricao: "Momento de inércia (y)", valor: fmtNum(r.Iy, 1), unidade: "cm⁴" },
          { simbolo: "W_x,sup", descricao: "Módulo resistente (fibra superior)", valor: fmtNum(r.Wx_sup, 1), unidade: "cm³", formula: "I_x / y_sup" },
          { simbolo: "W_x,inf", descricao: "Módulo resistente (fibra inferior)", valor: fmtNum(r.Wx_inf, 1), unidade: "cm³", formula: "I_x / y_inf" },
          { simbolo: "i_x", descricao: "Raio de giração (x)", valor: fmtNum(r.ix, 3), unidade: "cm", formula: "√(I_x / A)" },
          { simbolo: "i_y", descricao: "Raio de giração (y)", valor: fmtNum(r.iy, 3), unidade: "cm", formula: "√(I_y / A)" },
        ],
        notas: [
          `Fibras extremas em relação ao centroide: superior = ${fmtNum(r.fibras.ySup, 3)} cm; inferior = ${fmtNum(r.fibras.yInf, 3)} cm.`,
        ],
      },
    ],
  });
}

function descricaoViga(e: EntradaFlexao): { colunas: string[]; linhas: (string | number)[][] } {
  const sec =
    e.secao.forma === "retangular"
      ? [["Seção", "Retangular"], ["b (cm)", e.secao.b], ["h (cm)", e.secao.h]]
      : [["Seção", "T"], ["bf (cm)", e.secao.bf], ["hf (cm)", e.secao.hf], ["bw (cm)", e.secao.bw], ["h (cm)", e.secao.h]];
  const linhas: (string | number)[][] = [
    ...sec,
    ["d (cm)", e.d],
    ["fck (MPa)", e.fck],
    ["Aço", e.aco],
    ["Mk (kN·m)", e.Mk],
    ["γf", e.gamaF],
  ];
  if (e.Vk != null) linhas.push(["Vk (kN)", e.Vk]);
  if (e.vao != null) linhas.push(["Vão (m)", e.vao]);
  if (e.mServ != null) linhas.push(["M serviço (kN·m)", e.mServ]);
  return { colunas: ["Parâmetro", "Valor"], linhas };
}

function memoriaVigaConcreto(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = vigaSchema.parse(entradas);
  const r = calcularViga(e);
  const desc = descricaoViga(e);

  const secoes: MemoriaDoc["secoes"] = [
    {
      titulo: "Dados de entrada",
      tabelas: [{ titulo: "Geometria e materiais", colunas: desc.colunas, linhas: desc.linhas }],
    },
    {
      titulo: "Parâmetros de cálculo (NBR 6118:2023)",
      valores: [
        { simbolo: "λ", descricao: "Coeficiente do bloco retangular", valor: fmtNum(r.params.lambda, 3) },
        { simbolo: "αc", descricao: "Coeficiente de redução do concreto", valor: fmtNum(r.params.alphaC, 4) },
        { simbolo: "fcd", descricao: "Resistência de cálculo do concreto", valor: fmtNum(r.params.fcd * 10, 2), unidade: "MPa", formula: "fck / γc" },
        { simbolo: "fyd", descricao: "Resistência de cálculo do aço", valor: fmtNum(r.params.fyd * 10, 1), unidade: "MPa", formula: "fyk / γs" },
        { simbolo: "Md", descricao: "Momento de cálculo", valor: fmtNum(r.md / 100, 2), unidade: "kN·m", formula: "γf · Mk" },
        { simbolo: "(x/d)lim", descricao: "Limite de ductilidade", valor: fmtNum(r.xLimRatio, 2) },
      ],
    },
    {
      titulo: "Dimensionamento à flexão (ELU)",
      valores: [
        { simbolo: "x", descricao: "Profundidade da linha neutra", valor: fmtNum(r.x, 2), unidade: "cm" },
        { simbolo: "x/d", descricao: "Posição relativa da LN", valor: fmtNum(r.xd, 3) },
        { simbolo: "Domínio", descricao: "Domínio de deformação", valor: r.dominio },
        { simbolo: "As", descricao: "Armadura de tração", valor: fmtNum(r.As, 2), unidade: "cm²" },
        { simbolo: "As'", descricao: "Armadura de compressão", valor: fmtNum(r.AsLinha, 2), unidade: "cm²" },
        { simbolo: "As,mín", descricao: "Armadura mínima", valor: fmtNum(r.AsMin, 2), unidade: "cm²" },
        { simbolo: "As,máx", descricao: "Armadura máxima (4% Ac)", valor: fmtNum(r.AsMax, 2), unidade: "cm²" },
      ],
      notas: r.alertas.length > 0 ? r.alertas : ["Verificação de flexão simples atendida."],
    },
  ];

  // Seção de cisalhamento (quando Vk informado).
  if (e.Vk != null) {
    const c = calcularCisalhamento({ bw: larguraAlma(e.secao), d: e.d, fck: e.fck, Vk: e.Vk, gamaF: e.gamaF });
    secoes.push({
      titulo: "Cisalhamento (NBR 6118, Modelo I)",
      valores: [
        { simbolo: "VSd", descricao: "Cortante de cálculo", valor: fmtNum(c.vsd, 1), unidade: "kN", formula: "γf · Vk" },
        { simbolo: "VRd2", descricao: "Resistência da biela comprimida", valor: fmtNum(c.vRd2, 1), unidade: "kN" },
        { simbolo: "Vc", descricao: "Parcela do concreto", valor: fmtNum(c.vc, 1), unidade: "kN" },
        { simbolo: "Vsw", descricao: "Parcela dos estribos", valor: fmtNum(c.vsw, 1), unidade: "kN", formula: "VSd − Vc" },
        { simbolo: "Asw/s", descricao: "Armadura transversal", valor: fmtNum(c.aswSadotar, 2), unidade: "cm²/m" },
        { simbolo: "Asw/s,mín", descricao: "Armadura transversal mínima", valor: fmtNum(c.aswSmin, 2), unidade: "cm²/m" },
        { simbolo: "s,máx", descricao: "Espaçamento longitudinal máximo", valor: fmtNum(c.sMax, 1), unidade: "cm" },
      ],
      notas: c.alertas.length > 0 ? c.alertas : ["Verificação ao cisalhamento atendida."],
    });
  }

  // Seção de flecha (quando vão e momento de serviço informados).
  const f = flechaE01(e, r.As, r.AsLinha);
  if (f) {
    secoes.push({
      titulo: "Flecha (ELS — inércia de Branson)",
      paragrafos: ["Hipótese: viga biapoiada com carga uniformemente distribuída."],
      valores: [
        { simbolo: "Ecs", descricao: "Módulo de elasticidade secante", valor: fmtNum(f.ecs, 0), unidade: "MPa" },
        { simbolo: "Mr", descricao: "Momento de fissuração", valor: fmtNum(f.mr, 2), unidade: "kN·m" },
        { simbolo: "Ma", descricao: "Momento de serviço (quase permanente)", valor: fmtNum(f.ma, 2), unidade: "kN·m" },
        { simbolo: "I_eq", descricao: "Inércia equivalente (Branson)", valor: fmtNum(f.ieq, 0), unidade: "cm⁴" },
        { simbolo: "δ_i", descricao: "Flecha imediata", valor: fmtNum(f.flechaImediata, 3), unidade: "cm" },
        { simbolo: "αf", descricao: "Fator de fluência", valor: fmtNum(f.alphaF, 3) },
        { simbolo: "δ_∞", descricao: "Flecha total (diferida)", valor: fmtNum(f.flechaTotal, 3), unidade: "cm", formula: "δ_i·(1+αf)" },
        { simbolo: "δ_lim", descricao: "Limite L/250", valor: fmtNum(f.limite, 3), unidade: "cm" },
      ],
      notas: f.alertas.length > 0 ? f.alertas : ["Flecha dentro do limite L/250."],
    });
  }

  return montarMemoriaBase({ ...base, secoes });
}

function memoriaAncoragem(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = ancoragemSchema.parse(entradas);
  const r = calcularAncoragem(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Bitola (mm)", e.phiMm],
              ["Aço", e.aco],
              ["fck (MPa)", e.fck],
              ["Aderência", e.aderencia === "boa" ? "Boa" : "Má"],
              ["Gancho", e.gancho ? "Sim" : "Não"],
              ["As,calc/As,ef", e.razaoAs],
              ["% emendadas", e.pctEmendadas],
            ],
          },
        ],
      },
      {
        titulo: "Ancoragem (NBR 6118, 9.4)",
        valores: [
          { simbolo: "fbd", descricao: "Tensão de aderência de cálculo", valor: fmtNum(r.fbd, 3), unidade: "MPa", formula: "η1·η2·η3·fctd" },
          { simbolo: "lb", descricao: "Comprimento de ancoragem básico", valor: fmtNum(r.lb, 1), unidade: "cm", formula: "(φ/4)·(fyd/fbd)" },
          { simbolo: "lb,nec", descricao: "Comprimento de ancoragem necessário", valor: fmtNum(r.lbNec, 1), unidade: "cm" },
          { simbolo: "lb,mín", descricao: "Comprimento mínimo", valor: fmtNum(r.lbMin, 1), unidade: "cm" },
        ],
      },
      {
        titulo: "Traspasse (NBR 6118, 9.5)",
        valores: [
          { simbolo: "α0t", descricao: "Coeficiente de traspasse", valor: fmtNum(r.alpha0t, 2) },
          { simbolo: "l0t", descricao: "Comprimento de traspasse", valor: fmtNum(r.l0t, 1), unidade: "cm" },
          { simbolo: "l0t,mín", descricao: "Traspasse mínimo", valor: fmtNum(r.l0tMin, 1), unidade: "cm" },
        ],
      },
    ],
  });
}

function memoriaResumoAco(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = resumoAcoSchema.parse(entradas);
  const r = calcularResumoAco(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Resumo de aço por bitola (NBR 7480)",
        tabelas: [
          {
            colunas: ["Bitola (mm)", "Qtde", "Comp. total (m)", "Peso (kg)"],
            linhas: r.porBitola.map((l) => [l.bitolaMm, l.quantidade, fmtNum(l.comprimentoTotalM, 2), fmtNum(l.pesoKg, 2)]),
          },
        ],
        valores: [
          { simbolo: "Peso total", descricao: "Peso de aço (sem perda)", valor: fmtNum(r.pesoTotalKg, 2), unidade: "kg" },
          { simbolo: "Perda", descricao: "Acréscimo de perda/ponta", valor: fmtNum(r.perdaPct, 0), unidade: "%" },
          { simbolo: "Peso c/ perda", descricao: "Peso total considerando perda", valor: fmtNum(r.pesoComPerdaKg, 2), unidade: "kg" },
        ],
      },
    ],
  });
}

function memoriaEstacaSpt(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = estacaSchema.parse(entradas);
  const r = calcularEstaca(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [
          { colunas: ["Estaca", "Diâmetro (cm)"], linhas: [[ESTACAS[e.estaca].label, e.diametroCm]] },
          {
            titulo: "Perfil de sondagem (SPT)",
            colunas: ["Camada", "Solo", "NSPT", "Espessura (m)"],
            linhas: e.camadas.map((c, i) => [i + 1, SOLOS_ESTACA[c.solo].label, c.nspt, c.espessuraM]),
          },
        ],
      },
      {
        titulo: "Aoki-Velloso (1975)",
        valores: [
          { simbolo: "Rp", descricao: "Resistência de ponta", valor: fmtNum(r.aoki.rp, 1), unidade: "kN" },
          { simbolo: "Rl", descricao: "Resistência por atrito lateral", valor: fmtNum(r.aoki.rl, 1), unidade: "kN" },
          { simbolo: "Rult", descricao: "Carga última", valor: fmtNum(r.aoki.rult, 1), unidade: "kN" },
          { simbolo: "Radm", descricao: "Carga admissível (FS=2)", valor: fmtNum(r.aoki.radm, 1), unidade: "kN" },
        ],
      },
      {
        titulo: "Décourt-Quaresma",
        valores: [
          { simbolo: "Rp", descricao: "Resistência de ponta", valor: fmtNum(r.decourt.rp, 1), unidade: "kN" },
          { simbolo: "Rl", descricao: "Resistência por atrito lateral", valor: fmtNum(r.decourt.rl, 1), unidade: "kN" },
          { simbolo: "Radm", descricao: "Carga admissível (Rp/4 + Rl/1,3)", valor: fmtNum(r.decourt.radm, 1), unidade: "kN" },
        ],
        notas: ["Coeficientes empíricos — conferir contra o relatório de sondagem e a prática local."],
      },
    ],
  });
}

function memoriaSapataSpt(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = sapataSptSchema.parse(entradas);
  const r = calcularSapataSpt(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Carga vertical Fz", `${fmtNum(e.fz, 1)} kN`],
              ["Fator de majoração FM", fmtNum(e.fm, 2)],
              ["Cota de apoio", `${fmtNum(e.profundidadeM, 2)} m`],
            ],
          },
          {
            titulo: "Perfil de sondagem abaixo da cota de apoio",
            colunas: ["Camada", "Solo", "NSPT", "Espessura (m)"],
            linhas: e.camadas.map((c, i) => [i + 1, SOLOS_SPT[c.solo].label, c.nspt, c.espessuraM]),
          },
        ],
      },
      {
        titulo: "Tensão admissível estimada (Alonso)",
        valores: [
          { simbolo: "N", descricao: "NSPT na cota de apoio", valor: r.nApoio, unidade: "golpes" },
          {
            simbolo: "σadm",
            descricao: "Tensão admissível estimada",
            valor: fmtNum(r.sigmaAdmKpa, 0),
            unidade: "kPa",
            formula: "N/5 (kgf/cm²)",
          },
        ],
        notas: [
          "Correlação empírica de anteprojeto (válida para N ≤ 20). Não substitui laudo geotécnico: " +
            "com σadm de ensaio, dimensionar pela sapata isolada (E21).",
        ],
      },
      {
        titulo: "Dimensionamento da base",
        valores: [
          {
            simbolo: "A",
            descricao: "Área necessária",
            valor: fmtNum(r.areaM2, 2),
            unidade: "m²",
            formula: "FM·Fz/σadm",
            substituicao: `${fmtNum(e.fm, 2)}·${fmtNum(e.fz, 1)}/${fmtNum(r.sigmaAdmKpa, 0)}`,
          },
          { simbolo: "B", descricao: "Lado da sapata quadrada (múltiplo de 10 cm)", valor: r.ladoCm, unidade: "cm" },
        ],
      },
      {
        titulo: "Verificação do bulbo de tensões",
        valores: [
          { simbolo: "z", descricao: "Profundidade do bulbo (2B)", valor: fmtNum(r.bulboM, 2), unidade: "m" },
          { simbolo: "N,bulbo", descricao: "N médio ponderado dentro do bulbo", valor: fmtNum(r.nBulbo, 1), unidade: "golpes" },
          { simbolo: "σadm,bulbo", descricao: "Tensão admissível no bulbo", valor: fmtNum(r.sigmaAdmBulboKpa, 0), unidade: "kPa" },
        ],
        notas:
          r.alertas.length > 0
            ? r.alertas
            : ["σadm no bulbo ≥ σadm na cota de apoio — não há camada mais fraca governando."],
      },
    ],
  });
}

function memoriaRecalqueFundacao(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = recalqueSchema.parse(entradas);
  const r = calcularRecalque(e);

  if (r.modo === "elastico") {
    return montarMemoriaBase({
      ...base,
      secoes: [
        {
          titulo: "Recalque imediato (teoria da elasticidade)",
          valores: [
            { simbolo: "q", descricao: "Tensão aplicada", valor: fmtNum(r.qKpa, 1), unidade: "kPa", formula: "Fz/(B·L)" },
            { descricao: "Rigidez da sapata", valor: r.rigida ? "rígida" : "flexível", formula: "Hb ≥ máx[(B−bp)/3, (L−lp)/3]" },
            { descricao: "Relação L/B", valor: fmtNum(r.lb, 2) },
            { simbolo: "Iw", descricao: "Fator de forma", valor: fmtNum(r.iw, 4), formula: "interp. 0,86 (L/B=1) … 1,17 (L/B=2)" },
            { simbolo: "ρ", descricao: "Recalque imediato", valor: fmtNum(r.recalqueMm, 2), unidade: "mm", formula: "q·B·(1−ν²)/Eu·Iw" },
          ],
          notas: r.alertas,
        },
      ],
    });
  }

  if (r.modo === "fatias") {
    return montarMemoriaBase({
      ...base,
      secoes: [
        {
          titulo: "Recalque imediato por fatias (Holl + Teixeira & Godoy)",
          valores: [
            { simbolo: "q", descricao: "Tensão aplicada", valor: fmtNum(r.qKpa, 1), unidade: "kPa" },
            { simbolo: "ρ", descricao: "Recalque total", valor: fmtNum(r.recalqueMm, 2), unidade: "mm", formula: "Σ ρᵢ = Σ Δσᵢ·Δzᵢ/E_Si" },
          ],
          tabelas: [
            {
              titulo: "Fatias",
              colunas: ["Fatia", "z (m)", "Δz (m)", "E_S (kPa)", "Δσ (kPa)", "ρᵢ (mm)"],
              linhas: r.fatias.map((f) => [
                f.i,
                fmtNum(f.zM, 2),
                fmtNum(f.dzM, 2),
                fmtNum(f.esKpa, 0),
                fmtNum(f.dSigmaKpa, 2),
                fmtNum(f.rhoMm, 3),
              ]),
            },
          ],
          imagens: [{ titulo: "Recalque por fatia", svg: svgRecalqueFatias(r.fatias) }],
          notas: r.alertas.length > 0 ? r.alertas : ["Es estimado do SPT (Teixeira & Godoy) — conferir com ensaio quando houver."],
        },
      ],
    });
  }

  if (r.modo === "adensamento" && e.modo === "adensamento") {
    return montarMemoriaBase({
      ...base,
      secoes: [
        {
          titulo: "Recalque por adensamento primário",
          valores: [
            { simbolo: "ρa", descricao: "Recalque teórico", valor: fmtNum(r.rhoTeoricoCm, 2), unidade: "cm", formula: "Cc·H/(1+e0)·log(σ'f/σ'p)" },
            { simbolo: "ρreal", descricao: "Recalque corrigido", valor: fmtNum(r.rhoRealCm, 2), unidade: "cm", formula: "μ·ρa (Skempton–Bjerrum)" },
            { descricao: "Tempo para recalque total", valor: fmtNum(r.t100Anos, 2), unidade: "anos", formula: "t = 2,0·Hd²/cv" },
            { descricao: "Tempo para U = 50%", valor: fmtNum(r.t50Meses, 1), unidade: "meses" },
            { descricao: `Grau de adensamento em ${fmtNum(e.tDias, 0)} dias`, valor: fmtNum(r.ut * 100, 1), unidade: "%" },
            { descricao: "Drenagem da camada", valor: e.drenagem === "dupla" ? "dupla (Hd = H/2)" : "simples (Hd = H)" },
            { descricao: "Recalque no instante t", valor: fmtNum(r.rhoTdiasCm, 2), unidade: "cm", formula: "U(t)·ρreal" },
          ],
          notas: r.alertas,
        },
      ],
    });
  }

  if (r.modo !== "secundaria") throw new Error("Modo E28 inconsistente.");
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Compressão secundária e recalque total",
        valores: [
          { simbolo: "ρs", descricao: "Recalque secundário", valor: fmtNum(r.rhoSecundariaCm, 2), unidade: "cm", formula: "Cα·log(t2/t1)·H" },
          { simbolo: "ρt", descricao: "Recalque total", valor: fmtNum(r.rhoTotalCm, 2), unidade: "cm", formula: "ρi + ρa + ρs" },
          { descricao: "Verificação", valor: r.aceitavel ? "ACEITÁVEL" : "NÃO ACEITÁVEL" },
        ],
        notas: r.alertas,
      },
    ],
  });
}

function memoriaDescidaCargas(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = descidaSchema.parse(entradas);
  const r = calcularDescida(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Pavimentos (do topo à base)",
        tabelas: [
          {
            colunas: ["Pavimento", "Área (m²)", "g (kN/m²)", "q (kN/m²)", "Extra (kN)"],
            linhas: e.pavimentos.map((p) => [p.nome, p.area, p.g, p.q, p.extra ?? 0]),
          },
        ],
      },
      {
        titulo: "Acúmulo de cargas (NBR 6120:2019)",
        tabelas: [
          {
            titulo: "Carga acumulada por nível",
            colunas: ["Nível", "N perm. acum. (kN)", "N acid. acum. (kN)", "N total acum. (kN)"],
            linhas: r.niveis.map((n) => [
              n.nome,
              fmtNum(n.ngAcum, 1),
              fmtNum(n.nqAcum, 1),
              fmtNum(n.nAcum, 1),
            ]),
          },
        ],
        valores: [
          { simbolo: "Ng", descricao: "Carga permanente acumulada (base)", valor: fmtNum(r.ngTotal, 1), unidade: "kN" },
          { simbolo: "Nq", descricao: "Carga acidental acumulada (base)", valor: fmtNum(r.nqTotal, 1), unidade: "kN" },
          { simbolo: "ξ", descricao: "Fator de redução da acidental", valor: fmtNum(r.fator, 2) },
          { simbolo: "Nq,red", descricao: "Acidental reduzida", valor: fmtNum(r.nqReduzido, 1), unidade: "kN", formula: "ξ · Nq" },
          { simbolo: "N", descricao: "Carga vertical de projeto (base)", valor: fmtNum(r.nTotal, 1), unidade: "kN", formula: "Ng + Nq,red" },
        ],
        notas: [
          "Sobrecargas de uso (q) conforme Tabela 10 da NBR 6120:2019.",
          r.fator < 1
            ? `Redução da acidental aplicada (ξ = ${fmtNum(r.fator, 2)}), conforme NBR 6120:2019 (6.2.2).`
            : "Sem redução da carga acidental (ξ = 1,00). Verificar a aplicabilidade da redução por nº de pavimentos (NBR 6120:2019, 6.2.2).",
        ],
      },
    ],
  });
}

function linhasTrecho(nome: string, t: TrechoResultado, automatico: boolean): (string | number)[][] {
  return [
    [
      nome,
      `DN${t.dn} (${t.polegadas})${automatico ? " — adotado pelo cálculo" : ""}`,
      fmtNum(t.internoMm, 1),
      fmtNum(t.velocidadeMs, 2),
      fmtNum(t.perdaUnitaria, 4),
      fmtNum(t.comprimentoTotalM, 1),
      fmtNum(t.perdaMca, 2),
    ],
  ];
}

const COLUNAS_TRECHO = ["Trecho", "Diâmetro", "D interno (mm)", "v (m/s)", "J (m/m)", "L + Leq (m)", "hf (mca)"];

function valoresMotor(m: DimensionamentoMotor) {
  return [
    { simbolo: "P", descricao: "Potência absorvida", valor: fmtNum(Math.max(0, m.potenciaCv), 2), unidade: "cv", formula: "γ·Q·Hm ÷ (η · 735,5)" },
    { simbolo: "margem", descricao: "Margem de segurança", valor: fmtNum(m.margem * 100, 0), unidade: "%", formula: "por faixa de potência" },
    { simbolo: "P_motor", descricao: "Potência com margem", valor: fmtNum(Math.max(0, m.comMargemCv), 2), unidade: "cv", formula: "P · (1 + margem)" },
    {
      simbolo: "Motor",
      descricao: "Motor comercial",
      // Sem motor: ou a altura manométrica não pede bomba (Hm ≤ 0, potência zero ou negativa), ou passa da tabela.
      valor: m.motorCv != null ? fmtNum(m.motorCv, 2) : m.potenciaCv <= 0 ? "não se aplica (Hm ≤ 0)" : "acima da tabela",
      unidade: m.motorCv != null ? "cv" : "",
    },
  ];
}

function memoriaBombaRecalque(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = recalqueBombaSchema.parse(entradas);
  const r = calcularRecalqueBomba(e);
  const ocup = e.ocupacao === "personalizado" ? null : OCUPACOES[e.ocupacao];

  const linhasEntrada: (string | number)[][] = [["Origem do consumo", ORIGENS_CONSUMO[e.origem]]];
  if (e.origem === "ocupacao") {
    linhasEntrada.push(
      ["Ocupação", ocup ? ocup.label : "Personalizada"],
      ["Unidades de consumo", `${fmtNum(e.unidades ?? 0, 2)}${ocup ? ` (${ocup.unidade})` : ""}`],
      ["Consumo por unidade (L/dia)", fmtNum(r.consumoDiarioL / (e.unidades ?? 1), 2)],
    );
  }
  linhasEntrada.push(
    ["Consumo diário (L/dia)", fmtNum(r.consumoDiarioL, 0)],
    ["Funcionamento da bomba (h/dia)", fmtNum(e.horasFuncionamento, 1)],
    ["Altura de sucção (m)", fmtNum(e.alturaSuccaoM, 2)],
    ["Altura de recalque (m)", fmtNum(e.alturaRecalqueM, 2)],
    ["Sucção: comprimento real + equivalente (m)", `${fmtNum(e.comprimentoSuccaoM, 1)} + ${fmtNum(e.leqSuccaoM, 1)}`],
    ["Recalque: comprimento real + equivalente (m)", `${fmtNum(e.comprimentoRecalqueM, 1)} + ${fmtNum(e.leqRecalqueM, 1)}`],
    ["Coeficiente C de Hazen-Williams", fmtNum(e.coeficienteHW, 0)],
    ["Rendimento do conjunto motor-bomba", `${fmtNum(e.rendimento * 100, 0)} %`],
  );

  return montarMemoriaBase({
    ...base,
    secoes: [
      { titulo: "Dados de entrada", tabelas: [{ colunas: ["Parâmetro", "Valor"], linhas: linhasEntrada }] },
      {
        titulo: "Vazão e diâmetros",
        valores: [
          { simbolo: "Q", descricao: "Vazão de recalque", valor: fmtNum(r.vazaoM3h, 2), unidade: "m³/h", formula: "CD ÷ horas de funcionamento" },
          { simbolo: "Q", descricao: "Vazão de recalque", valor: fmtNum(r.vazaoLs, 3), unidade: "L/s" },
          { simbolo: "D_F", descricao: "Diâmetro de Forchheimer", valor: fmtNum(r.forchheimerMm, 1), unidade: "mm", formula: "1,3 · (h/24)^¼ · √Q" },
        ],
        tabelas: [
          {
            colunas: COLUNAS_TRECHO,
            linhas: [...linhasTrecho("Recalque", r.recalque, r.recalqueAutomatico), ...linhasTrecho("Sucção", r.succao, r.succaoAutomatico)],
          },
        ],
        notas: [
          "Recalque: menor DN comercial de PVC soldável (NBR 5648) com diâmetro interno maior ou igual ao de Forchheimer. Sucção: DN imediatamente acima do recalque.",
          "J por Hazen-Williams: J = 10,643 · Q^1,85 · C^-1,85 · D^-4,87. As conexões entram como comprimento equivalente digitado (Leq).",
        ],
      },
      {
        titulo: "Altura manométrica e potência",
        valores: [
          { simbolo: "Hg", descricao: "Altura geométrica", valor: fmtNum(r.alturaGeometricaM, 2), unidade: "m", formula: "altura de sucção + altura de recalque" },
          { simbolo: "Σhf", descricao: "Perda de carga total", valor: fmtNum(r.perdaTotalMca, 2), unidade: "mca", formula: "hf recalque + hf sucção" },
          { simbolo: "Hm", descricao: "Altura manométrica", valor: fmtNum(r.alturaManometricaM, 2), unidade: "mca", formula: "Hg + Σhf" },
          ...valoresMotor(r.motor),
        ],
        notas: [
          "Valores padrão da calculadora (6 h/dia, C = 140, rendimento de 60 %), margem de potência por faixa (50 % até 2 cv, 30 % até 5, 20 % até 10, 15 % até 20, 10 % acima) e limites de velocidade (3,0 m/s no recalque, 2,0 m/s na sucção) são prática de projeto, não valores fixados pela norma. Os valores usados neste cálculo estão nos dados de entrada.",
          "O NPSH disponível não é calculado: confira com a curva da bomba escolhida.",
          ...r.alertas,
        ],
      },
    ],
  });
}

function memoriaBombaPiscina(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = piscinaBombaSchema.parse(entradas);
  const r = calcularPiscinaBomba(e);

  const linhasEntrada: (string | number)[][] = [["Forma", FORMAS_PISCINA[e.forma]]];
  if (e.forma === "retangular") {
    linhasEntrada.push(["Comprimento × largura (m)", `${fmtNum(e.comprimentoM ?? 0, 2)} × ${fmtNum(e.larguraM ?? 0, 2)}`]);
  } else if (e.forma === "circular") {
    linhasEntrada.push(["Diâmetro (m)", fmtNum(e.diametroM ?? 0, 2)]);
  }
  if (e.forma !== "volume") linhasEntrada.push(["Profundidade média (m)", fmtNum(e.profundidadeMediaM ?? 0, 2)]);
  linhasEntrada.push(
    ["Uso", USOS_PISCINA[e.uso].label],
    ["Tempo de recirculação (h)", `${fmtNum(r.horasRecirculacao, 1)}${e.horasRecirculacao != null ? " (informado)" : " (do uso)"}`],
    ["Sucção: comprimento real + equivalente (m)", `${fmtNum(e.comprimentoSuccaoM, 1)} + ${fmtNum(e.leqSuccaoM, 1)}`],
    ["Retorno: comprimento real + equivalente (m)", `${fmtNum(e.comprimentoRetornoM, 1)} + ${fmtNum(e.leqRetornoM, 1)}`],
    ["Perda nos equipamentos (mca)", fmtNum(e.perdaEquipamentosMca, 2)],
    ["Pressão residual nos retornos (mca)", fmtNum(e.pressaoRetornoMca, 2)],
    ["Taxa de filtração (m³/h por m²)", e.taxaFiltracao != null ? fmtNum(e.taxaFiltracao, 1) : "não informada"],
    ["Coeficiente C de Hazen-Williams", fmtNum(e.coeficienteHW, 0)],
    ["Rendimento do conjunto motor-bomba", `${fmtNum(e.rendimento * 100, 0)} %`],
  );

  const valoresVazao = [
    { simbolo: "V", descricao: "Volume da piscina", valor: fmtNum(r.volumeM3, 2), unidade: "m³" },
    { simbolo: "Q", descricao: "Vazão de recirculação", valor: fmtNum(r.vazaoM3h, 2), unidade: "m³/h", formula: "V ÷ tempo de recirculação" },
    { simbolo: "Q", descricao: "Vazão de recirculação", valor: fmtNum(r.vazaoLs, 3), unidade: "L/s" },
  ];
  if (r.areaFiltranteM2 != null) {
    valoresVazao.push({ simbolo: "A_f", descricao: "Área filtrante", valor: fmtNum(r.areaFiltranteM2, 2), unidade: "m²", formula: "Q ÷ taxa de filtração" });
  }

  return montarMemoriaBase({
    ...base,
    secoes: [
      { titulo: "Dados de entrada", tabelas: [{ colunas: ["Parâmetro", "Valor"], linhas: linhasEntrada }] },
      {
        titulo: "Volume, vazão e diâmetros",
        valores: valoresVazao,
        tabelas: [
          {
            colunas: COLUNAS_TRECHO,
            linhas: [...linhasTrecho("Sucção", r.succao, r.succaoAutomatico), ...linhasTrecho("Retorno", r.retorno, r.retornoAutomatico)],
          },
        ],
        notas: [
          "DN adotado pelo cálculo: o menor de PVC soldável (NBR 5648) com velocidade dentro do limite (1,8 m/s na sucção, 3,0 m/s no retorno).",
          "J por Hazen-Williams: J = 10,643 · Q^1,85 · C^-1,85 · D^-4,87. As conexões entram como comprimento equivalente digitado (Leq).",
        ],
      },
      {
        titulo: "Altura manométrica e potência",
        valores: [
          { simbolo: "Σhf", descricao: "Perda de carga na tubulação", valor: fmtNum(r.perdaTubulacaoMca, 2), unidade: "mca", formula: "hf sucção + hf retorno" },
          { simbolo: "Hm", descricao: "Altura manométrica", valor: fmtNum(r.alturaManometricaM, 2), unidade: "mca", formula: "Σhf + equipamentos + pressão nos retornos" },
          ...valoresMotor(r.motor),
        ],
        notas: [
          "Circuito fechado com superfície livre: não há desnível geométrico a vencer.",
          "Tempos de recirculação por uso (6 h residencial, 4 h coletivo, 2 h infantil), limites de velocidade, rendimento padrão de 50 % e margem de potência são prática de projeto a confirmar na NBR 10339.",
          "A perda dos equipamentos e a pressão nos retornos vêm do catálogo do fabricante. Não há valor padrão.",
          ...r.alertas,
        ],
      },
    ],
  });
}

function memoriaEsgotoInfiltracao(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = infiltracaoSchema.parse(entradas);
  const r = calcularInfiltracao(e);

  const linhasEntrada: (string | number)[][] = [["Contribuição", CONTRIBUICOES[e.contribuicao]]];
  if (e.contribuicao === "pessoas") {
    linhasEntrada.push(
      ["Pessoas", fmtNum(e.pessoas ?? 0, 0)],
      ["Contribuição por pessoa (L/pessoa·dia)", fmtNum(e.contribuicaoLPessoaDia ?? 0, 1)],
    );
  }
  linhasEntrada.push(
    ["Volume diário (L/dia)", fmtNum(r.volumeDiarioL, 0)],
    ["Origem do coeficiente de infiltração", ORIGENS_CI[e.origemCi]],
    ["Diâmetro do sumidouro (m)", fmtNum(e.diametroM, 2)],
    ["Unidades", fmtNum(e.unidades, 0)],
    ["Área do fundo", e.considerarFundo ? "conta" : "não conta (só a parede lateral)"],
    ["Profundidade do topo (m)", fmtNum(e.profundidadeTopoM, 2)],
    ["Nível d'água na sondagem (m)", e.nivelAguaM != null ? fmtNum(e.nivelAguaM, 2) : "não informado"],
    ["Distância mínima ao lençol (m)", fmtNum(e.distanciaMinimaLencolM, 2)],
  );

  const secoes: MemoriaDoc["secoes"] = [
    { titulo: "Dados de entrada", tabelas: [{ colunas: ["Parâmetro", "Valor"], linhas: linhasEntrada }] },
  ];

  if (e.origemCi === "percolacao") {
    secoes.push({
      titulo: "Teste de percolação",
      tabelas: [
        {
          colunas: ["Furo", "Tempo (min)", "Rebaixamento (cm)", "t (min/cm)", "Taxa (min/m)", "Ci (L/m²·dia)"],
          linhas: e.furos.map((f, i) => {
            const c = r.furos[i];
            return [i + 1, fmtNum(f.tempoMin, 1), fmtNum(f.rebaixamentoCm, 1), fmtNum(c.minPorCm, 2), fmtNum(c.minPorM, 0), fmtNum(c.ci, 2)];
          }),
        },
      ],
      notas: [
        "t = tempo ÷ rebaixamento (minutos para o nível baixar 1 cm). Ci = 490 ÷ (t + 2,5). Para sumidouro adota-se o menor Ci dos furos.",
      ],
    });
  }

  secoes.push({
    titulo: "Área de infiltração e sumidouro",
    valores: [
      { simbolo: "V", descricao: "Volume diário de esgoto", valor: fmtNum(r.volumeDiarioL, 0), unidade: "L/dia" },
      { simbolo: "Ci", descricao: "Coeficiente de infiltração adotado", valor: fmtNum(r.ciAdotado, 2), unidade: "L/m²·dia" },
      { simbolo: "A", descricao: "Área de infiltração necessária", valor: fmtNum(r.areaNecessariaM2, 2), unidade: "m²", formula: "V ÷ Ci" },
      { simbolo: "A_un", descricao: "Área por unidade", valor: fmtNum(r.areaPorUnidadeM2, 2), unidade: "m²", formula: "A ÷ unidades" },
      { simbolo: "H", descricao: "Profundidade útil por unidade", valor: fmtNum(r.profundidadeUtilM, 2), unidade: "m", formula: "A_un ÷ (π · D)" },
      { simbolo: "Fundo", descricao: "Profundidade do fundo", valor: fmtNum(r.profundidadeFundoM, 2), unidade: "m", formula: "topo + H" },
    ],
  });

  const notas: string[] = [
    "A NBR 7229:1993 e a NBR 13969:1997 foram substituídas pela NBR 17076:2024. Esta calculadora usa critérios de prática de projeto e das normas antigas, a conferir na NBR 17076:2024.",
    "Fora do escopo: vala de infiltração, filtro anaeróbio, camada impenetrável e distâncias a poços, divisas e edificações.",
    ...r.alertas,
  ];
  if (r.limite) {
    secoes.push({
      titulo: "Sondagem: nível d'água",
      valores: [
        { simbolo: "H_max", descricao: "Profundidade útil máxima acima do lençol", valor: fmtNum(r.limite.profundidadeMaximaM, 2), unidade: "m", formula: "nível d'água − distância mínima − topo" },
        { simbolo: "Folga", descricao: "Nível d'água − fundo", valor: fmtNum(r.limite.folgaM, 2), unidade: "m" },
        { simbolo: "Situação", descricao: "Distância mínima ao lençol", valor: r.limite.cabe ? "respeitada" : "não respeitada" },
        ...(r.limite.unidadesParaCaber != null
          ? [{ simbolo: "n", descricao: "Unidades iguais para caber acima do lençol", valor: fmtNum(r.limite.unidadesParaCaber, 0) }]
          : []),
      ],
      notas,
    });
  } else {
    secoes[secoes.length - 1].notas = notas;
  }

  return montarMemoriaBase({ ...base, secoes });
}

function memoriaReservatorios(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = reservatorioSchema.parse(entradas);
  const r = calcularReservatorio(e);
  const ocup = e.ocupacao === "personalizado" ? null : OCUPACOES[e.ocupacao];

  const linhasEntrada: (string | number)[][] = [
    ["Ocupação", ocup ? ocup.label : "Personalizada"],
    ["Unidades de consumo", `${fmtNum(e.unidades, 2)}${ocup ? ` (${ocup.unidade})` : ""}`],
    ["Consumo por unidade (L/dia)", fmtNum(r.consumoPorUnidade, 2)],
    ["Dias de reserva", fmtNum(e.diasReserva, 2)],
    ["Sistema", SISTEMAS_RESERVATORIO[e.sistema]],
  ];
  if (e.sistema === "inferior_superior") {
    linhasEntrada.push(["Fração do consumo no inferior", `${fmtNum(e.fracaoInferior * 100, 1)} %`]);
  }
  linhasEntrada.push([
    "Reserva técnica de incêndio",
    e.rtiModo === "nenhuma"
      ? "Não considerada"
      : e.rtiModo === "informada"
        ? `${fmtNum(e.rtiVolumeM3 ?? 0, 2)} m³ (informada)`
        : `${e.rtiHidrantes} hidrante(s) × ${fmtNum(e.rtiVazaoLMin ?? 0, 1)} L/min × ${fmtNum(e.rtiMinutos ?? 0, 0)} min`,
  ]);

  const linhasReservatorios: (string | number)[][] = [];
  const nomeEVolume = (nome: string, d: NonNullable<typeof r.inferior>) =>
    linhasReservatorios.push([
      nome,
      fmtNum(d.consumoL, 0),
      fmtNum(d.rtiL, 0),
      fmtNum(d.totalL, 0),
      fmtNum(d.totalM3, 2),
      d.areaM2 != null ? fmtNum(d.areaM2, 2) : "—",
      d.ladoQuadradoM != null ? fmtNum(d.ladoQuadradoM, 2) : "—",
    ]);
  if (r.inferior) nomeEVolume("Inferior", r.inferior);
  if (r.superior) nomeEVolume("Superior", r.superior);

  return montarMemoriaBase({
    ...base,
    secoes: [
      { titulo: "Dados de entrada", tabelas: [{ colunas: ["Parâmetro", "Valor"], linhas: linhasEntrada }] },
      {
        titulo: "Consumo e reserva",
        valores: [
          { simbolo: "CD", descricao: "Consumo diário", valor: fmtNum(r.consumoDiarioL, 0), unidade: "L", formula: "unidades × consumo por unidade" },
          { simbolo: "V_res", descricao: "Volume de reserva de consumo", valor: fmtNum(r.volumeReservaL, 0), unidade: "L", formula: "CD × dias de reserva" },
          { simbolo: "RTI", descricao: "Reserva técnica de incêndio", valor: fmtNum(r.rtiL, 0), unidade: "L" },
          { simbolo: "V_total", descricao: "Volume total a armazenar", valor: fmtNum(r.totalL, 0), unidade: "L", formula: "V_res + RTI" },
        ],
      },
      {
        titulo: "Reservatórios",
        tabelas: [
          {
            colunas: ["Reservatório", "Consumo (L)", "RTI (L)", "Total (L)", "Total (m³)", "Área (m²)", "Lado quadrado (m)"],
            linhas: linhasReservatorios,
          },
        ],
        notas: [
          "Área em planta = volume (m³) ÷ altura útil informada; lado quadrado = √área. Sem altura útil, ficam em branco.",
          "Os consumos por unidade são valores usuais de projeto; a NBR 5626 não os fixa. Dias de reserva e a divisão inferior/superior são prática de projeto.",
          "A reserva técnica de incêndio segue a instrução técnica do Corpo de Bombeiros do estado (NBR 13714 define a vazão mínima por tipo de hidrante).",
          ...r.alertas,
        ],
      },
    ],
  });
}

function memoriaCorrenteDemanda(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = demandaSchema.parse(entradas);
  const r = calcularDemanda(e);

  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Cargas",
        tabelas: [
          {
            colunas: ["Carga", "Qtd", "P unit. (W)", "fp", "η", "fd", "V", "Ligação"],
            linhas: e.cargas.map((c) => [
              c.descricao,
              c.quantidade,
              fmtNum(c.potenciaW, 1),
              fmtNum(c.fp, 2),
              fmtNum(c.rendimento, 2),
              fmtNum(c.fd, 2),
              fmtNum(c.tensaoV, 0),
              LIGACOES[c.ligacao],
            ]),
          },
        ],
      },
      {
        titulo: "Fatores de correção (NBR 5410)",
        valores: [
          {
            simbolo: "FCT",
            descricao: e.fctManual != null ? "Fator de temperatura (informado)" : `Fator de temperatura — ${ISOLACOES[e.isolacao]}, ambiente ${fmtNum(e.temperaturaC, 0)} °C (Tab. 40)`,
            valor: fmtNum(r.fct, 2),
          },
          {
            simbolo: "FCA",
            descricao: e.fcaManual != null ? "Fator de agrupamento (informado)" : `Fator de agrupamento — ${e.circuitosAgrupados} circuito(s) (Tab. 42)`,
            valor: fmtNum(r.fca, 2),
          },
        ],
      },
      {
        titulo: "Corrente por linha de carga",
        tabelas: [
          {
            colunas: ["Carga", "P absorvida (W)", "S (VA)", "Ib (A)", "Ib' = Ib/(FCT·FCA) (A)", "P demandada (W)"],
            linhas: r.linhas.map((l) => [
              l.descricao,
              fmtNum(l.pInstalada, 0),
              fmtNum(l.sAparente, 0),
              fmtNum(l.ib, 2),
              fmtNum(l.ibCorrigida, 2),
              fmtNum(l.pDemandada, 0),
            ]),
          },
        ],
        notas: [
          "P absorvida = quantidade × P ÷ η. Ib = P absorvida ÷ (k·V·fp), com k = 1 (monofásica) ou √3 (trifásica).",
          "Ib' é a corrente a comparar com a capacidade de condução do condutor (Tabelas 36 a 39 da NBR 5410).",
        ],
      },
      {
        titulo: "Carga demandada",
        valores: [
          { simbolo: "P_inst", descricao: "Potência instalada (absorvida)", valor: fmtNum(r.pInstaladaW / 1000, 2), unidade: "kW" },
          { simbolo: "D", descricao: "Demanda", valor: fmtNum(r.pDemandadaW / 1000, 2), unidade: "kW", formula: "Σ P absorvida × fd" },
          { simbolo: "D", descricao: "Demanda aparente", valor: fmtNum(r.sDemandadaVA / 1000, 2), unidade: "kVA", formula: "Σ (P demandada ÷ fp)" },
          { simbolo: "fp_médio", descricao: "Fator de potência médio da demanda", valor: fmtNum(r.fpMedio, 3), formula: "kW ÷ kVA" },
          { simbolo: "fd_global", descricao: "Fator de demanda global", valor: fmtNum(r.fatorDemandaGlobal, 3), formula: "demanda ÷ instalada" },
          {
            simbolo: "I_total",
            descricao: `Corrente total da demanda (${LIGACOES[e.alimentacaoLigacao].toLowerCase()}, ${fmtNum(e.alimentacaoTensaoV, 0)} V)`,
            valor: fmtNum(r.correnteTotalA, 1),
            unidade: "A",
            formula: "kVA ÷ (k·V)",
          },
        ],
        notas: [
          "A demanda aparente é a soma aritmética das potências aparentes (a favor da segurança); a soma vetorial exigiria o ângulo de cada carga.",
          "Os fatores de demanda não vêm da NBR 5410: seguem a concessionária e o tipo de carga, e foram digitados por linha.",
          ...r.alertas,
        ],
      },
    ],
  });
}

const ROTULO_ELU: Record<string, string> = {
  normal: "Última normal",
  especial: "Última especial / de construção",
  excepcional: "Última excepcional",
};

function memoriaCombinacoesAcoes(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = combosSchema.parse(entradas);
  const r = calcularCombos(e);

  const linhasELU = (Object.keys(r.elu) as (keyof typeof r.elu)[]).flatMap((tipo) =>
    r.elu[tipo].combinacoes.map((c) => [
      ROTULO_ELU[tipo],
      c.principal ?? "—",
      fmtNum(c.fd, 1),
      c === r.elu[tipo].governante ? "★" : "",
    ]),
  );

  const linhasELS = [
    ["Quase-permanente", r.els.quasePermanente.principal ?? "—", fmtNum(r.els.quasePermanente.fd, 1), "★"],
    ...r.els.frequente.combinacoes.map((c) => [
      "Frequente",
      c.principal ?? "—",
      fmtNum(c.fd, 1),
      c === r.els.frequente.governante ? "★" : "",
    ]),
    ...r.els.rara.combinacoes.map((c) => [
      "Rara",
      c.principal ?? "—",
      fmtNum(c.fd, 1),
      c === r.els.rara.governante ? "★" : "",
    ]),
  ];

  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Ações",
        tabelas: [
          {
            titulo: "Permanentes (Gk)",
            colunas: ["Ação", "Gk", "Situação"],
            linhas: e.permanentes.map((p) => [p.nome, p.gk, p.favoravel ? "Favorável" : "Desfavorável"]),
          },
          ...(e.variaveis.length > 0
            ? [
                {
                  titulo: "Variáveis (Qk)",
                  colunas: ["Ação", "Qk", "Tipo (ψ0 / ψ1 / ψ2)"],
                  linhas: e.variaveis.map((q) => {
                    const t = TIPOS_VARIAVEL[q.tipo];
                    return [q.nome, q.qk, `${t.label} (${t.psi0} / ${t.psi1} / ${t.psi2})`];
                  }),
                },
              ]
            : []),
        ],
      },
      {
        titulo: "Combinações últimas — ELU (NBR 8681:2003)",
        tabelas: [
          {
            colunas: ["Combinação", "Ação principal", "Fd", "Gov."],
            linhas: linhasELU,
          },
        ],
        valores: [
          { simbolo: "Fd,ELU", descricao: "Governante (última normal)", valor: fmtNum(r.elu.normal.governante.fd, 1) },
        ],
        notas: [
          "γ por tipo: normal 1,4/1,0 (perm.) e 1,4 (var.); especial 1,3/1,0 e 1,2; excepcional 1,2/1,0 e 1,0 (NBR 6118:2014 Tab. 11.1).",
          "A combinação excepcional usa aqui a estrutura da normal (ψ0 nas secundárias); a NBR 8681 (5.1.5) admite ψ0,ef e o valor próprio da ação excepcional.",
        ],
      },
      {
        titulo: "Combinações de serviço — ELS",
        tabelas: [
          {
            colunas: ["Combinação", "Ação principal", "Fd", "Gov."],
            linhas: linhasELS,
          },
        ],
        notas: [
          "Quase-permanente: ΣGk + Σψ2·Qk. Frequente: ΣGk + ψ1·Q1 + Σψ2·Qj. Rara: ΣGk + Q1 + Σψ1·Qj.",
        ],
      },
    ],
  });
}

function memoriaPilarConcreto(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = pilarSchema.parse(entradas);
  const r = calcularPilar(e);
  const kNm = (kNcm: number) => fmtNum(kNcm / 100, 2);

  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Seção b × h (cm)", `${e.b} × ${e.h}`],
              ["fck (MPa)", e.fck],
              ["Aço", e.aco],
              ["d' (cm)", e.dLinha ?? 4],
              ["Nd (kN)", e.Nd],
              ["Mdx, Mdy (kN·m)", `${e.Mdx ?? 0} ; ${e.Mdy ?? 0}`],
              ["le,x / le,y (cm)", `${e.lex} / ${e.ley}`],
              ["αb / α (interação)", `${e.alphaB ?? 1} / ${e.alphaInteracao ?? 1}`],
            ],
          },
        ],
      },
      {
        titulo: "Esbeltez e 2ª ordem (NBR 6118:2023)",
        tabelas: [
          {
            colunas: ["Direção", "λ", "λ1", "Esbelto?", "M1d,mín (kN·m)", "M2d (kN·m)", "Md,tot (kN·m)"],
            linhas: [
              ["x (prof. h)", fmtNum(r.dirX.lambda, 1), fmtNum(r.dirX.lambda1, 1), r.dirX.esbelto ? "sim" : "não", kNm(r.dirX.m1dMin), kNm(r.dirX.m2d), kNm(r.dirX.mdTot)],
              ["y (prof. b)", fmtNum(r.dirY.lambda, 1), fmtNum(r.dirY.lambda1, 1), r.dirY.esbelto ? "sim" : "não", kNm(r.dirY.m1dMin), kNm(r.dirY.m2d), kNm(r.dirY.mdTot)],
            ],
          },
        ],
        valores: [
          { simbolo: "ν", descricao: "Força normal adimensional", valor: fmtNum(r.nu, 3), formula: "Nd/(Ac·fcd)" },
        ],
        notas: [
          "2ª ordem pelo método do pilar-padrão com curvatura aproximada (1/r = 0,005/[h(ν+0,5)] ≤ 0,005/h), válido para λ ≤ 90.",
        ],
      },
      {
        titulo: "Dimensionamento à flexo-compressão oblíqua",
        valores: [
          { simbolo: "As,nec", descricao: "Armadura necessária", valor: fmtNum(r.AsNec, 2), unidade: "cm²" },
          { simbolo: "As,mín", descricao: "Armadura mínima", valor: fmtNum(r.AsMin, 2), unidade: "cm²", formula: "máx(0,4%·Ac ; 0,15·Nd/fyd)" },
          { simbolo: "As", descricao: "Armadura adotada", valor: fmtNum(r.As, 2), unidade: "cm²" },
          { simbolo: "ρ", descricao: "Taxa geométrica", valor: fmtNum(r.taxaGeom, 2), unidade: "%" },
          { simbolo: "Σ", descricao: "Interação biaxial no As adotado", valor: fmtNum(r.interacao, 3), formula: "(Mdx/Mxr)^α + (Mdy/Myr)^α ≤ 1" },
          { simbolo: "Arranjo", descricao: "Sugestão de barras", valor: `${r.nBarras} ø${r.phi} mm` },
        ],
        notas:
          r.alertas.length > 0
            ? r.alertas
            : ["Verificação à flexo-compressão oblíqua atendida (interação ≤ 1)."],
      },
    ],
  });
}

function memoriaLajeMacica(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = lajeSchema.parse(entradas);
  const r = calcularLaje(e);

  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados de entrada",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Vinculação", CASOS_LAJE[e.caso]],
              ["lx × ly (cm)", `${Math.min(e.lx, e.ly)} × ${Math.max(e.lx, e.ly)}`],
              ["λ = ly/lx", fmtNum(r.lambda, 3)],
              ["Espessura h (cm)", e.h],
              ["Carga p (kN/m²)", e.p],
              ["fck (MPa) / Aço", `${e.fck} / ${e.aco}`],
            ],
          },
        ],
      },
      {
        titulo: "Momentos e armaduras por direção (tabelas de Bares)",
        tabelas: [
          {
            colunas: ["Esforço", "M (kN·m/m)", "As (cm²/m)"],
            linhas: r.momentos.map((m) => [m.simbolo, fmtNum(m.m, 2), fmtNum(m.as, 2)]),
          },
        ],
        valores: [
          { simbolo: "As,mín", descricao: "Armadura mínima de laje (0,67·ρmín)", valor: fmtNum(r.asMin, 2), unidade: "cm²/m" },
        ],
        notas: [
          "M = μ · p · lx² / 100 (μ das tabelas de Bares–Pinheiro, carga uniforme, laje armada em cruz).",
          "As por flexão simples de faixa de 1 m; adota-se o maior entre o calculado e As,mín.",
        ],
      },
      {
        titulo: "Flecha (ELS, Tabela de Bares + fissuração de Branson)",
        valores: [
          { simbolo: "Ecs", descricao: "Módulo de elasticidade secante", valor: fmtNum(r.ecs, 0), unidade: "MPa" },
          { simbolo: "Mr", descricao: "Momento de fissuração (dir. lx)", valor: fmtNum(r.mr, 2), unidade: "kN·m/m", formula: "1,5·fctm·Ic/yt" },
          { simbolo: "Ma", descricao: "Momento de serviço (dir. lx)", valor: fmtNum(r.maServ, 2), unidade: "kN·m/m" },
          { simbolo: "Ic", descricao: "Inércia bruta (faixa 1 m)", valor: fmtNum(r.ic, 0), unidade: "cm⁴" },
          { simbolo: "I_II", descricao: "Inércia no estádio II", valor: fmtNum(r.iII, 0), unidade: "cm⁴" },
          { simbolo: "I_eq", descricao: "Inércia equivalente (Branson)", valor: fmtNum(r.ieq, 0), unidade: "cm⁴" },
          { simbolo: "a_i,br", descricao: "Flecha imediata (seção bruta)", valor: fmtNum(r.flechaImediataBruta, 3), unidade: "cm", formula: "(α/100)·p·lx⁴/(Ecs·h³)" },
          { simbolo: "a_i", descricao: "Flecha imediata (fissurada)", valor: fmtNum(r.flechaImediata, 3), unidade: "cm", formula: "a_i,br·Ic/Ieq" },
          { simbolo: "a_∞", descricao: "Flecha total (diferida)", valor: fmtNum(r.flechaTotal, 3), unidade: "cm", formula: "a_i·(1+αf)" },
          { simbolo: "a_lim", descricao: "Limite L/250", valor: fmtNum(r.flechaLimite, 3), unidade: "cm" },
        ],
        notas:
          r.alertas.length > 0
            ? r.alertas
            : [`Seção não fissurada (Ma ≤ Mr): flecha pela seção bruta. Fluência por αf = ${fmtNum(e.alphaF ?? 1.32, 2)}.`],
      },
    ],
  });
}

function memoriaEscada(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = escadaSchema.parse(entradas);
  const r = calcularEscada(e);
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Dados e cargas",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Degrau (piso × espelho)", `${e.piso} × ${e.espelho} cm`],
              ["Inclinação α", `${fmtNum(r.alphaGraus, 1)}°`],
              ["Lance + patamar", `${e.aLance} + ${e.aPatamar ?? 0} cm (L = ${fmtNum(r.L, 2)} m)`],
              ["Espessura hl", `${e.hLaje} cm`],
              ["Vinculação", VINCULACOES[e.vinculacao ?? "biapoiado"]],
              ["Sobrecarga q", `${e.q ?? 3} kN/m²`],
            ],
          },
        ],
        valores: [
          { simbolo: "g_lance", descricao: "Permanente do lance", valor: fmtNum(r.gLance, 2), unidade: "kN/m²" },
          { simbolo: "g_patamar", descricao: "Permanente do patamar", valor: fmtNum(r.gPatamar, 2), unidade: "kN/m²" },
          { simbolo: "w_lance", descricao: "Carga total do lance", valor: fmtNum(r.wLance, 2), unidade: "kN/m" },
        ],
      },
      {
        titulo: "Esforços e armadura (faixa de 1 m)",
        valores: [
          { simbolo: "RA / RB", descricao: "Reações de apoio", valor: `${fmtNum(r.ra, 1)} / ${fmtNum(r.rb, 1)}`, unidade: "kN/m" },
          { simbolo: "M_vão", descricao: "Momento positivo máximo", valor: fmtNum(r.mVaoMax, 2), unidade: "kN·m/m" },
          { simbolo: "M_apoio", descricao: "Momento negativo de apoio", valor: fmtNum(r.mApoioMax, 2), unidade: "kN·m/m" },
          { simbolo: "As_vão", descricao: "Armadura positiva", valor: fmtNum(r.asVao, 2), unidade: "cm²/m" },
          { simbolo: "As_apoio", descricao: "Armadura negativa", valor: fmtNum(r.asApoio, 2), unidade: "cm²/m" },
          { simbolo: "As,mín", descricao: "Armadura mínima", valor: fmtNum(r.asMin, 2), unidade: "cm²/m" },
        ],
        notas: ["Momentos pela vinculação escolhida (método das forças, EI constante). As por flexão simples."],
      },
      {
        titulo: "Flecha (ELS, com fissuração de Branson)",
        valores: [
          { simbolo: "a_i", descricao: "Flecha imediata", valor: fmtNum(r.flechaImediata, 3), unidade: "cm" },
          { simbolo: "a_∞", descricao: "Flecha total (diferida)", valor: fmtNum(r.flechaTotal, 3), unidade: "cm" },
          { simbolo: "a_lim", descricao: "Limite L/250", valor: fmtNum(r.flechaLimite, 3), unidade: "cm" },
        ],
        notas: ["Flecha por carga uniforme equivalente, coeficiente da vinculação, com Ieq de Branson na seção de vão."],
      },
    ],
  });
}

function memoriaPuncao(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = puncaoSchema.parse(entradas);
  const r = calcularPuncao(e);
  const secoes: MemoriaDoc["secoes"] = [
    {
      titulo: "Dados de entrada",
      tabelas: [
        {
          colunas: ["Parâmetro", "Valor"],
          linhas: [
            ["Posição do pilar", POSICOES[e.posicao]],
            ["Seção do pilar c1 × c2", `${e.c1} × ${e.c2} cm`],
            ["Altura útil d", `${e.d} cm`],
            ["fck", `${e.fck} MPa`],
            ["FSd", `${e.fSd} kN`],
            ["MSd", `${e.mSd ?? 0} kN·m`],
            ["ρx / ρy (flexão)", `${e.rhoX ?? 0.5}% / ${e.rhoY ?? 0.5}%`],
          ],
        },
      ],
    },
    {
      titulo: "Perímetros e coeficiente β (NBR 6118 19.5.2.2)",
      valores: [
        { simbolo: "u0", descricao: "Perímetro do contorno C (pilar)", valor: fmtNum(r.u0, 1), unidade: "cm" },
        { simbolo: "u1", descricao: "Perímetro do contorno C' (2d)", valor: fmtNum(r.u1, 1), unidade: "cm" },
        { simbolo: "Wp", descricao: "Módulo plástico do perímetro", valor: fmtNum(r.wp, 0), unidade: "cm²" },
        { simbolo: "K", descricao: "Coeficiente (Tabela 19.2, c1/c2)", valor: fmtNum(r.k, 2) },
        { simbolo: "β", descricao: "Amplificação por excentricidade", valor: fmtNum(r.beta, 3), formula: "1 + K·MSd·u1/(Wp·FSd)" },
      ],
    },
    {
      titulo: "Verificações de tensão (NBR 6118 19.5.3)",
      valores: [
        { simbolo: "τSd,C", descricao: "Tensão no contorno C", valor: fmtNum(r.tauSd0, 3), unidade: "MPa", formula: "β·FSd/(u0·d)" },
        { simbolo: "τRd2", descricao: "Resistência da biela", valor: fmtNum(r.tauRd2, 3), unidade: "MPa", formula: "0,27·αv·fcd" },
        { simbolo: "τSd,C'", descricao: "Tensão no contorno C'", valor: fmtNum(r.tauSd1, 3), unidade: "MPa", formula: "β·FSd/(u1·d)" },
        { simbolo: "τRd1", descricao: "Resistência sem armadura", valor: fmtNum(r.tauRd1, 3), unidade: "MPa", formula: "0,13·(1+√(20/d))·(100ρfck)^⅓" },
      ],
      notas: [
        r.okBiela ? "Biela comprimida OK (τSd,C ≤ τRd2)." : "Biela comprimida NÃO atende — aumentar pilar/altura/fck.",
        r.precisaArmadura ? "τSd,C' > τRd1: necessária armadura de punção." : "τSd,C' ≤ τRd1: dispensa armadura de punção.",
      ],
    },
  ];
  if (r.precisaArmadura) {
    secoes.push({
      titulo: "Armadura de punção (NBR 6118 19.5.3.3)",
      valores: [
        { simbolo: "Asw", descricao: "Armadura por perímetro", valor: fmtNum(r.asw, 2), unidade: "cm²" },
        { simbolo: "sr", descricao: "Espaçamento radial adotado", valor: fmtNum(r.sr, 1), unidade: "cm" },
        { simbolo: "uout", descricao: "Perímetro onde dispensa armadura (C'')", valor: fmtNum(r.uout, 1), unidade: "cm" },
        { simbolo: "dist C''", descricao: "Distância do pilar até C''", valor: fmtNum(r.distC2, 1), unidade: "cm" },
      ],
      notas: ["Estender a armadura de punção até o contorno C'' (≥ 2d além da última linha de conectores)."],
    });
  }
  return montarMemoriaBase({ ...base, secoes });
}

function memoriaSapataIsolada(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = sapataSchema.parse(entradas);
  const r = calcularSapata(e);
  const secoes: MemoriaDoc["secoes"] = [
    {
      titulo: "Dados e dimensionamento da base (NBR 6122)",
      tabelas: [
        {
          colunas: ["Parâmetro", "Valor"],
          linhas: [
            ["Carga Nk", `${e.nk} kN`],
            ["σadm do solo", `${e.sigmaAdm} kPa`],
            ["Pilar", `${e.ap} × ${e.bp} cm`],
            ["Peso próprio estimado", `${e.pesoProprioPct ?? 5}%`],
          ],
        },
      ],
      valores: [
        { simbolo: "A", descricao: "Área da base", valor: fmtNum(r.area, 2), unidade: "m²", formula: "Nk·(1+pp)/σadm" },
        { simbolo: "a × b", descricao: "Dimensões adotadas (abas iguais)", valor: `${r.a} × ${r.b}`, unidade: "cm" },
        { simbolo: "σsolo", descricao: "Tensão no solo", valor: fmtNum(r.sigmaSolo, 0), unidade: "kPa" },
      ],
      notas: [r.sigmaOk ? "σsolo ≤ σadm — OK." : "σsolo > σadm — aumentar a base."],
    },
    {
      titulo: "Rigidez e método (NBR 6118 22.6)",
      valores: [
        { simbolo: "h", descricao: "Altura da sapata", valor: `${e.h}`, unidade: "cm" },
        { simbolo: "h,rígida", descricao: "h mínimo para rígida", valor: fmtNum(r.hMinRigida, 1), unidade: "cm", formula: "(a−ap)/3" },
        { simbolo: "Classificação", descricao: "Comportamento", valor: r.rigida ? "Rígida (bielas-tirantes)" : "Flexível (flexão + punção)" },
      ],
    },
    {
      titulo: r.metodo === "bielas" ? "Armadura por bielas-tirantes (22.6.2)" : "Armadura por flexão (22.6.3)",
      valores: [
        { simbolo: "balanço a/b", descricao: "Abas", valor: `${fmtNum(r.balancoA, 1)} / ${fmtNum(r.balancoB, 1)}`, unidade: "cm" },
        { simbolo: "As(a) calc", descricao: "Armadura calculada, dir. a", valor: fmtNum(r.asACalcPorM, 2), unidade: "cm²/m", formula: r.metodo === "bielas" ? "Nd·(a−ap)/(8d·fyd)" : "Md/(fyd·z)" },
        { simbolo: "As(b) calc", descricao: "Armadura calculada, dir. b", valor: fmtNum(r.asBCalcPorM, 2), unidade: "cm²/m" },
        { simbolo: "As,mín", descricao: "Armadura mínima", valor: fmtNum(r.asMin, 2), unidade: "cm²/m" },
        { simbolo: "As(a) adot", descricao: "Adotada, dir. a", valor: fmtNum(r.asAporM, 2), unidade: "cm²/m" },
        { simbolo: "As(b) adot", descricao: "Adotada, dir. b", valor: fmtNum(r.asBporM, 2), unidade: "cm²/m" },
      ],
      notas: r.alertas.length > 0 ? r.alertas : ["Verificações atendidas."],
    },
  ];
  if (r.puncao) {
    secoes.push({
      titulo: "Verificação à punção (NBR 6118 19.5)",
      valores: [
        { simbolo: "τSd,C'", descricao: "Tensão no contorno C'", valor: fmtNum(r.puncao.tauSd1, 3), unidade: "MPa" },
        { simbolo: "τRd1", descricao: "Resistência sem armadura", valor: fmtNum(r.puncao.tauRd1, 3), unidade: "MPa" },
        { simbolo: "τSd,C", descricao: "Tensão na biela", valor: fmtNum(r.puncao.tauSd0, 3), unidade: "MPa" },
        { simbolo: "τRd2", descricao: "Resistência da biela", valor: fmtNum(r.puncao.tauRd2, 3), unidade: "MPa" },
      ],
      notas: [
        r.puncao.okBiela ? "Biela OK." : "Biela esmaga — aumentar h.",
        r.puncao.precisaArmadura ? "Necessita armadura de punção." : "Dispensa armadura de punção.",
      ],
    });
  }
  return montarMemoriaBase({ ...base, secoes });
}

function memoriaSapataExcentrica(entradas: Record<string, unknown>, base: BaseArgs): MemoriaDoc {
  const e = sapataExcSchema.parse(entradas);
  const r = calcularSapataExc(e);

  if (r.modo === "isolada" && e.modo === "isolada") {
    return montarMemoriaBase({
      ...base,
      secoes: [
        {
          titulo: "Sapata excêntrica isolada — tensões no solo",
          tabelas: [
            {
              colunas: ["Parâmetro", "Valor"],
              linhas: [
                ["Nk / Mk", `${e.nk} kN / ${e.mk ?? 0} kN·m`],
                ["Base a × b", `${e.a} × ${e.b} cm`],
                ["e = M/N", `${fmtNum(r.e, 1)} cm`],
                ["a/6 (limite do núcleo)", `${fmtNum(r.emax, 1)} cm`],
                ["Comportamento", r.descola ? "Triangular (descolamento)" : "Trapezoidal"],
              ],
            },
          ],
          valores: [
            { simbolo: "σmax", descricao: "Tensão máxima no solo", valor: fmtNum(r.sigmaMax, 0), unidade: "kPa", formula: r.descola ? "2N/(b·3(a/2−e))" : "N/A·(1+6e/a)" },
            { simbolo: "σmin", descricao: "Tensão mínima no solo", valor: fmtNum(r.sigmaMin, 0), unidade: "kPa" },
            { simbolo: "As", descricao: "Armadura (flexão no balanço)", valor: fmtNum(r.asA, 2), unidade: "cm²/m" },
          ],
          notas: r.alertas.length > 0 ? r.alertas : ["σmax ≤ σadm — verificação atendida."],
        },
        {
          titulo: "Diagrama de tensões",
          imagens: [
            {
              titulo: r.descola ? "Diagrama triangular (com descolamento)" : "Diagrama trapezoidal",
              svg: svgTensaoSolo({
                a: e.a,
                sigmaMax: r.sigmaMax,
                sigmaMin: r.sigmaMin,
                descola: r.descola,
                xContatoCm: r.descola ? 3 * (e.a / 2 - r.e) : undefined,
              }),
            },
          ],
        },
      ],
    });
  }

  if (r.modo !== "viga_equilibrio" || e.modo !== "viga_equilibrio") {
    throw new Error("Modo E22 inconsistente.");
  }
  return montarMemoriaBase({
    ...base,
    secoes: [
      {
        titulo: "Viga de equilíbrio (alavanca) — reações",
        tabelas: [
          {
            colunas: ["Parâmetro", "Valor"],
            linhas: [
              ["Pilar de divisa P1", `${e.p1} kN`],
              ["Pilar interno P2", `${e.p2} kN`],
              ["Distância entre eixos ℓ", `${e.ell} cm`],
              ["Sapata de divisa a1 (× ap1)", `${e.a1} (${e.ap1}) cm`],
            ],
          },
        ],
        valores: [
          { simbolo: "e", descricao: "Excentricidade do centroide da sapata de divisa", valor: fmtNum(r.e, 1), unidade: "cm", formula: "(a1−ap1)/2" },
          { simbolo: "R1", descricao: "Reação na sapata de divisa (majorada)", valor: fmtNum(r.r1, 1), unidade: "kN", formula: "P1·ℓ/(ℓ−e)" },
          { simbolo: "R2", descricao: "Reação na sapata interna (aliviada)", valor: fmtNum(r.r2, 1), unidade: "kN", formula: "P2−α·(R1−P1)" },
        ],
        notas: [
          `Fator de alívio adotado α = ${fmtNum(e.pctAlivio * 100, 0)}% do alívio teórico ΔP = R1−P1 = ${fmtNum(r.deltaP2, 1)} kN.`,
          "O alívio integral (α = 100%) só se realiza com a viga efetivamente rígida e executada como calculada.",
        ],
      },
      {
        titulo: "Viga de equilíbrio — esforços e armadura",
        valores: [
          { simbolo: "M", descricao: "Momento de cálculo da viga", valor: fmtNum(r.mViga, 1), unidade: "kN·m", formula: "R1·e" },
          { simbolo: "V", descricao: "Força transferida (cortante)", valor: fmtNum(r.vViga, 1), unidade: "kN" },
          { simbolo: "As,viga", descricao: "Armadura de flexão da viga", valor: fmtNum(r.asViga, 2), unidade: "cm²" },
        ],
        notas: ["Viga dimensionada à flexão (E01) para a seção bw × h informada."],
      },
      {
        titulo: "Sapatas",
        tabelas: [
          {
            colunas: ["Sapata", "Dimensões (cm)", "σsolo (kPa)", "As (cm²/m)"],
            linhas: [
              ["Divisa", `${e.a1} × ${r.b1}`, fmtNum(r.sigma1, 0), "—"],
              ["Interna", `${r.a2} × ${r.b2}`, fmtNum(r.sigma2, 0), fmtNum(r.as2porM, 2)],
            ],
          },
        ],
        notas: r.alertas.length > 0 ? r.alertas : ["Sapata interna dimensionada como isolada (E21) para R2."],
      },
    ],
  });
}
