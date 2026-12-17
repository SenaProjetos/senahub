"use client";

import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { Segmentado } from "@/components/ferramentas/segmentado";
import type { Turbulencia } from "@/modules/ferramentas/calc/vento/abaco-ca";
import { NOTA_GRUPO_S3, ROTULO_CATEGORIA, ROTULO_GRUPO_S3, ROTULO_SISTEMA } from "@/modules/ferramentas/calc/vento/tabelas";
import type { Categoria, GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";
import type { ConteudoVento } from "@/modules/estudos/vento/conteudo";

import { CampoEscolha, idDoAlvo, RotuloCampo, type PropsEtapa } from "./comum";

type Ct = ConteudoVento["ct"];

const CURTO = <T extends string>(r: Record<T, string>) =>
  Object.fromEntries((Object.keys(r) as T[]).map((k) => [k, r[k].split(" — ")[0]])) as Record<T, string>;
const CATEGORIA_CURTA = CURTO(ROTULO_CATEGORIA);
const GRUPO_S3_CURTO = CURTO(ROTULO_GRUPO_S3);

const ROTULO_CT: Record<"0.01" | "0.02" | "0.04", string> = {
  "0.01": "0,01 — superfícies lisas",
  "0.02": "0,02 — nervuras transversais",
  "0.04": "0,04 — ondulações ou nervuras",
};

const OPCOES_TURBULENCIA = [
  { valor: "baixa", rotulo: "Baixa (Figura 4)" },
  { valor: "alta", rotulo: "Alta (Figura 5)" },
] as const;

/**
 * Condições de 6.1.3.1 para o vento de alta turbulência (a escolha é do engenheiro; o sistema não as verifica): a
 * altura do prédio até o dobro da altura média das edificações vizinhas, numa extensão a barlavento que cresce com a
 * altura do prédio.
 */
const CONDICOES_ALTA_TURBULENCIA = [
  "A altura do prédio não passa do dobro da altura média das edificações vizinhas,",
  "e essas edificações se estendem, na direção e no sentido do vento, por pelo menos:",
  "500 m, para prédio de até 40 m de altura;",
  "1 000 m, para prédio de até 55 m;",
  "2 000 m, para prédio de até 70 m;",
  "3 000 m, para prédio de até 80 m.",
];

/** Etapa 4 — Escolhas: categoria de rugosidade, S3, turbulência, vizinhança, fv, Ct e o sistema estrutural (T1). */
export function EtapaEscolhas({ doc, atualizar, podeEditar }: PropsEtapa) {
  const set = <K extends keyof ConteudoVento>(campo: K, v: ConteudoVento[K]) => atualizar((d) => ({ ...d, [campo]: v }));
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Card id={idDoAlvo("escolhas")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
        <CabecalhoCartao n={1} titulo="Terreno e uso" />
        <div className="space-y-3 p-4">
          <CampoEscolha<Categoria>
            id="vento-categoria"
            rotulo="Categoria de rugosidade (5.3)"
            valor={doc.categoria}
            opcoes={ROTULO_CATEGORIA}
            curtos={CATEGORIA_CURTA}
            placeholder="Escolha a categoria"
            desabilitado={!podeEditar}
            onChange={(v) => set("categoria", v)}
          />
          {doc.categoria && <p className="text-xs text-muted-foreground">{ROTULO_CATEGORIA[doc.categoria]}</p>}
          <CampoEscolha<GrupoS3>
            id="vento-grupo-s3"
            rotulo="Grupo do S3 (Tabela 4)"
            valor={doc.grupoS3}
            opcoes={ROTULO_GRUPO_S3}
            curtos={GRUPO_S3_CURTO}
            desabilitado={!podeEditar}
            onChange={(v) => set("grupoS3", v)}
          />
          <p className="text-xs text-muted-foreground">
            {ROTULO_GRUPO_S3[doc.grupoS3]}. {NOTA_GRUPO_S3}
          </p>
          <CampoEscolha
            id="vento-sistema"
            rotulo="Sistema estrutural (T1, Tabela 31)"
            valor={doc.sistema}
            opcoes={ROTULO_SISTEMA}
            desabilitado={!podeEditar}
            onChange={(v) => set("sistema", v)}
          />
        </div>
      </Card>

      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao n={2} titulo="Turbulência, vizinhança e atrito" />
        <div className="space-y-3 p-4">
          <div id="vento-turbulencia" tabIndex={-1} className="space-y-1 outline-none">
            <RotuloCampo>Turbulência do vento</RotuloCampo>
            <Segmentado<Turbulencia>
              opcoes={OPCOES_TURBULENCIA}
              valor={doc.turbulencia}
              onChange={(v) => podeEditar && set("turbulencia", v)}
              rotulo="Turbulência do vento"
              className="w-full max-w-sm"
            />
          </div>
          <div className="rounded-sm bg-muted/40 p-3 text-xs">
            <p className="font-semibold">Alta turbulência só quando as condições de 6.1.3.1 se cumprem:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
              {CONDICOES_ALTA_TURBULENCIA.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={doc.vizinhanca} disabled={!podeEditar} onCheckedChange={(v) => set("vizinhanca", v === true)} className="mt-0.5" />
            Há efeitos de vizinhança (excentricidade de 15% em vez de 7,5%)
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1">
              <RotuloCampo htmlFor="vento-fv">fv — fator de vizinhança (6.4)</RotuloCampo>
              <CampoNumero id="vento-fv" rotulo="Fator de vizinhança fv" valor={doc.fv > 0 ? doc.fv : null} casas={2} placeholder="digite" desabilitado={!podeEditar} onChange={(v) => set("fv", v ?? 0)} />
            </div>
            <CampoEscolha<"0.01" | "0.02" | "0.04">
              id="vento-ct"
              rotulo="Ct — atrito (6.1.5)"
              valor={String(doc.ct) as "0.01" | "0.02" | "0.04"}
              opcoes={ROTULO_CT}
              desabilitado={!podeEditar}
              onChange={(v) => set("ct", Number(v) as Ct)}
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
