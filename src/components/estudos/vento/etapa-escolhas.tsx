"use client";

import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { Segmentado } from "@/components/ferramentas/segmentado";
import type { Turbulencia } from "@/modules/ferramentas/calc/vento/abaco-ca";
import { NOTA_GRUPO_S3, ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3, ROTULO_SISTEMA } from "@/modules/ferramentas/calc/vento/tabelas";
import type { Categoria, GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";
import type { ConteudoVento } from "@/modules/estudos/vento/conteudo";

import { BotaoConfirmar, CampoEscolha, idDoAlvo, RotuloCampo, type PropsEtapa } from "./comum";

type Ct = ConteudoVento["ct"];

const CURTO = <T extends string>(r: Record<T, string>) =>
  Object.fromEntries((Object.keys(r) as T[]).map((k) => [k, r[k].split(" — ")[0]])) as Record<T, string>;
const CATEGORIA_CURTA = CURTO(ROTULO_CATEGORIA);
const GRUPO_S3_CURTO = CURTO(ROTULO_GRUPO_S3);


const OPCOES_TURBULENCIA = [
  { valor: "baixa", rotulo: "Baixa (Figura 4)" },
  { valor: "alta", rotulo: "Alta (Figura 5)" },
] as const;

/**
 * Vizinhança que 6.1.3.1 pede a barlavento para o vento ser de alta turbulência, pela altura do prédio. O motor só
 * confere a proporção da planta (condição a) e a altura até 80 m; a vizinhança (condição b) é o engenheiro quem vê.
 */
const EXTENSAO_DA_VIZINHANCA = [
  ["até 40 m", "500 m"],
  ["até 55 m", "1 000 m"],
  ["até 70 m", "2 000 m"],
  ["até 80 m", "3 000 m"],
] as const;

/**
 * Etapa 4 — Escolhas: categoria de rugosidade, S3, turbulência, vizinhança, fv, Ct e o sistema estrutural (T1). Quase
 * todas nascem com um padrão: o engenheiro confirma o conjunto, para o padrão não passar sem ninguém ver.
 */
export function EtapaEscolhas(p: PropsEtapa) {
  const { doc, atualizar, podeEditar } = p;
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
            <p className="font-semibold">Quando usar a alta turbulência (6.1.3.1)</p>
            <p className="mt-1 text-muted-foreground">Vale para prédio em forma de caixa, com até 80 m de altura, que cumpre as duas condições:</p>
            <ol className="mt-1 list-[lower-alpha] space-y-1 pl-5 text-muted-foreground">
              <li>a profundidade, na direção do vento, é maior que um terço da largura exposta (ℓ2/ℓ1 &gt; 1/3). O sistema confere;</li>
              <li>
                a altura do prédio é de no máximo duas vezes a altura média dos vizinhos, e essa vizinhança ocupa, do lado de onde o vento vem, pelo menos:
                <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                  {EXTENSAO_DA_VIZINHANCA.map(([altura, extensao]) => (
                    <li key={altura}>
                      {extensao}, com prédio de {altura};
                    </li>
                  ))}
                </ul>
                Esta é com você.
              </li>
            </ol>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={doc.vizinhanca} disabled={!podeEditar} onCheckedChange={(v) => set("vizinhanca", v === true)} className="mt-0.5" />
            Há efeitos de vizinhança (excentricidade de 15% em vez de 7,5%)
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1">
              <RotuloCampo htmlFor="vento-fv">fv — fator de vizinhança (6.4)</RotuloCampo>
              <CampoNumero id="vento-fv" rotulo="Fator de vizinhança fv" valor={doc.fv > 0 ? doc.fv : null} casas={2} placeholder="digite" desabilitado={!podeEditar} onChange={(v) => v !== null && set("fv", v)} />
            </div>
            <CampoEscolha<"0.01" | "0.02" | "0.04">
              id="vento-ct"
              rotulo="Ct — atrito (6.1.5)"
              valor={String(doc.ct) as "0.01" | "0.02" | "0.04"}
              opcoes={ROTULO_CT}
              desabilitado={!podeEditar}
              onChange={(v) => set("ct", Number(v) as Ct)}
            />
            <p className="col-span-2 text-xs text-muted-foreground">Ct {ROTULO_CT[String(doc.ct) as "0.01" | "0.02" | "0.04"]}.</p>
          </div>
        </div>
      </Card>

      <Card className="min-w-0 gap-0 py-0 xl:col-span-2">
        <CabecalhoCartao n={3} titulo="Conferência das escolhas" />
        <div className="space-y-2 p-4">
          <p className="text-sm text-muted-foreground">
            Só a categoria não tem padrão; o resto já vem preenchido. Confira os dois cartões e confirme. Com alta turbulência, vizinhança ou fv diferente de 1, a confirmação cai se a altura do prédio mudar.
          </p>
          <BotaoConfirmar {...p} item="escolhas" />
        </div>
      </Card>
    </div>
  );
}
