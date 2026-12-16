/**
 * IFC4 de teste para a extração da geometria do vento: N pavimentos-caixa por edifício, em MILLI ou METRE, com 1 ou 2
 * `IfcBuilding`. Cada pavimento tem uma caixa (`IfcBuildingElementProxy`) com a planta escolhida e a altura do
 * pé-direito, e um móvel (`IfcFurnishingElement`) bem fora da planta, que a extração tem de ignorar. A base é
 * `coordenacao/federado/fixture-ifc.ts`. Comprimentos das opções em metros; o arquivo sai na unidade pedida.
 */

export type OpcoesPredioDeTeste = {
  unidade?: "MILLI" | "METRE";
  /** Quantos `IfcBuilding` (o segundo fica 100 m a +X do primeiro e tem um pavimento a menos). */
  predios?: 1 | 2;
  pavimentos?: number;
  /** Pé-direito, em m. */
  peDireito?: number;
  /** "retangulo" = 20 × 10 m; "L" = 20 × 20 m sem o quadrado de 10 × 10 m do canto (+X, +Y). */
  planta?: "retangulo" | "L";
  /** Cota do edifício no terreno do arquivo (z do placement do `IfcBuilding`), em m. */
  cotaBase?: number;
  /** Elevation dos pavimentos gravada em branco (`$`): a extração cai no placement. */
  semElevation?: boolean;
  semente?: string;
};

const PLANTAS: Record<"retangulo" | "L", [number, number][]> = {
  retangulo: [
    [0, 0],
    [20, 0],
    [20, 10],
    [0, 10],
  ],
  L: [
    [0, 0],
    [20, 0],
    [20, 10],
    [10, 10],
    [10, 20],
    [0, 20],
  ],
};

/** Número no formato STEP (sempre com ponto decimal). */
function num(n: number): string {
  const s = String(Number(n.toFixed(6)));
  return s.includes(".") || s.includes("e") ? s : `${s}.`;
}

export function ifcPredioDeTeste(o: OpcoesPredioDeTeste = {}): string {
  const unidade = o.unidade ?? "MILLI";
  const f = unidade === "MILLI" ? 1000 : 1;
  const nPredios = o.predios ?? 1;
  const nPav = o.pavimentos ?? 3;
  const pd = o.peDireito ?? 3;
  const planta = PLANTAS[o.planta ?? "retangulo"];
  const cotaBase = o.cotaBase ?? 0;
  const semente = o.semente ?? "V";

  let proximo = 100;
  const id = () => proximo++;
  let nGuid = 0;
  // GlobalId de verdade começa com 0–3 (o analisador só aceita esses).
  const guid = () => `0${semente}${String(++nGuid).padStart(6, "0")}`.padEnd(22, "A").slice(0, 22);
  const linhas: string[] = [];
  const add = (n: number, texto: string) => linhas.push(`#${n}=${texto};`);

  const ponto3 = (x: number, y: number, z: number) => {
    const n = id();
    add(n, `IFCCARTESIANPOINT((${num(x * f)},${num(y * f)},${num(z * f)}))`);
    return n;
  };
  const ponto2 = (x: number, y: number) => {
    const n = id();
    add(n, `IFCCARTESIANPOINT((${num(x * f)},${num(y * f)}))`);
    return n;
  };
  const placement = (rel: number | null, x: number, y: number, z: number) => {
    const eixo = id();
    add(eixo, `IFCAXIS2PLACEMENT3D(#${ponto3(x, y, z)},$,$)`);
    const n = id();
    add(n, `IFCLOCALPLACEMENT(${rel == null ? "$" : `#${rel}`},#${eixo})`);
    return n;
  };
  /** Sólido extrudado de um polígono (m) na altura dada (m), como representação Body. */
  const forma = (poligono: [number, number][], altura: number) => {
    const pts = poligono.map(([x, y]) => ponto2(x, y));
    const poly = id();
    add(poly, `IFCPOLYLINE((${[...pts, pts[0]].map((p) => `#${p}`).join(",")}))`);
    const perfil = id();
    add(perfil, `IFCARBITRARYCLOSEDPROFILEDEF(.AREA.,$,#${poly})`);
    const solido = id();
    add(solido, `IFCEXTRUDEDAREASOLID(#${perfil},$,#9,${num(altura * f)})`);
    const rep = id();
    add(rep, `IFCSHAPEREPRESENTATION(#12,'Body','SweptSolid',(#${solido}))`);
    const def = id();
    add(def, `IFCPRODUCTDEFINITIONSHAPE($,$,(#${rep}))`);
    return def;
  };

  const unidadeComprimento = `#2=IFCSIUNIT(*,.LENGTHUNIT.,${unidade === "MILLI" ? ".MILLI." : "$"},.METRE.);`;
  const site = id();
  const sitePl = placement(null, 0, 0, 0);
  add(site, `IFCSITE('${guid()}',$,'Terreno',$,$,#${sitePl},$,$,.ELEMENT.,$,$,$,$,$)`);
  add(id(), `IFCRELAGGREGATES('${guid()}',$,$,$,#1,(#${site}))`);

  const edificios: number[] = [];
  for (let b = 0; b < nPredios; b++) {
    const dx = b * 100;
    const edPl = placement(sitePl, dx, 0, cotaBase);
    const ed = id();
    add(ed, `IFCBUILDING('${guid()}',$,'Edificio ${b + 1}',$,$,#${edPl},$,$,.ELEMENT.,$,$,$)`);
    edificios.push(ed);

    const pavs: number[] = [];
    const total = b === 0 ? nPav : Math.max(1, nPav - 1);
    for (let k = 0; k < total; k++) {
      const z = k * pd;
      const pavPl = placement(edPl, 0, 0, z);
      const pav = id();
      const elev = o.semElevation ? "$" : num(z * f);
      add(pav, `IFCBUILDINGSTOREY('${guid()}',$,'Pavimento ${k + 1}',$,$,#${pavPl},$,$,.ELEMENT.,${elev})`);
      pavs.push(pav);

      const caixa = id();
      add(
        caixa,
        `IFCBUILDINGELEMENTPROXY('${guid()}',$,'Caixa ${k + 1}',$,$,#${placement(pavPl, 0, 0, 0)},#${forma(planta, pd)},$,$)`,
      );
      // Móvel fora da planta: se entrasse, o contorno iria até x = 60 m.
      const movel = id();
      add(
        movel,
        `IFCFURNISHINGELEMENT('${guid()}',$,'Movel',$,$,#${placement(pavPl, 50, 0, 0)},#${forma(
          [
            [0, 0],
            [10, 0],
            [10, 1],
            [0, 1],
          ],
          1,
        )},$)`,
      );
      add(id(), `IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(#${caixa},#${movel}),#${pav})`);
    }
    add(id(), `IFCRELAGGREGATES('${guid()}',$,$,$,#${ed},(${pavs.map((p) => `#${p}`).join(",")}))`);
  }
  add(id(), `IFCRELAGGREGATES('${guid()}',$,$,$,#${site},(${edificios.map((e) => `#${e}`).join(",")}))`);

  return [
    "ISO-10303-21;",
    "HEADER;",
    "FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
    `FILE_NAME('predio-${semente}.ifc','2026-12-16T00:00:00',(''),(''),'','','');`,
    "FILE_SCHEMA(('IFC4'));",
    "ENDSEC;",
    "DATA;",
    `#1=IFCPROJECT('${guid()}',$,'Predio de teste',$,$,$,$,(#11),#7);`,
    unidadeComprimento,
    "#3=IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.);",
    "#7=IFCUNITASSIGNMENT((#2,#3));",
    "#8=IFCCARTESIANPOINT((0.,0.,0.));",
    "#9=IFCDIRECTION((0.,0.,1.));",
    "#10=IFCAXIS2PLACEMENT3D(#8,$,$);",
    "#11=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#10,$);",
    "#12=IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,#11,$,.MODEL_VIEW.,$);",
    ...linhas,
    "ENDSEC;",
    "END-ISO-10303-21;",
    "",
  ].join("\n");
}
