import { describe, expect, it } from "vitest";
import {
  lerTopico,
  statusDeBcf,
  bcfParaCamera,
  comentariosDoMarkup,
  MAX_TEXTO_COMENTARIO,
} from "@/modules/coordenacao/bcf/reader";
import { markupXml, viewpointXml } from "@/modules/coordenacao/bcf/writer";

describe("statusDeBcf", () => {
  it("mapeia status conhecidos (case-insensitive)", () => {
    expect(statusDeBcf("Open")).toBe("aberta");
    expect(statusDeBcf("resolved")).toBe("resolvida");
    expect(statusDeBcf("Closed")).toBe("fechada");
    expect(statusDeBcf("In Progress")).toBe("aberta");
  });
  it("desconhecido/null → aberta", () => {
    expect(statusDeBcf("Whatever")).toBe("aberta");
    expect(statusDeBcf(null)).toBe("aberta");
  });
});

describe("bcfParaCamera", () => {
  it("position = viewpoint; target ao longo da direção normalizada", () => {
    const { position, target } = bcfParaCamera([1, 2, 3], [0, 0, -2]); // direção -Z, não unitária
    expect(position).toEqual([1, 2, 3]);
    // normalize([0,0,-2]) = [0,0,-1]; target = [1,2,3] + [0,0,-10]
    expect(target).toEqual([1, 2, -7]);
  });
});

describe("lerTopico", () => {
  it("markup sem viewpoint: extrai campos, sem câmera/guids", () => {
    const markup = markupXml({
      guid: "abc-123",
      title: "Viga colidindo",
      description: "Conflito estrutural × hidráulica",
      status: "aberta",
      creationDate: "2026-07-22T10:00:00Z",
      creationAuthor: "fulano@sena",
      temViewpoint: false,
      temSnapshot: false,
      viewpointGuid: "vp-1",
    });
    const t = lerTopico(markup, null)!;
    expect(t.guid).toBe("abc-123");
    expect(t.title).toBe("Viga colidindo");
    expect(t.description).toBe("Conflito estrutural × hidráulica");
    expect(t.status).toBe("aberta");
    expect(t.creationAuthor).toBe("fulano@sena");
    expect(t.camera).toBeNull();
    expect(t.guids).toEqual([]);
  });

  it("round-trip com o writer: markup + viewpoint", () => {
    const markup = markupXml({
      guid: "topic-guid-1",
      title: "Título com <tag> & 'aspas'",
      description: "Descrição",
      status: "resolvida",
      creationDate: "2026-07-22T12:00:00Z",
      creationAuthor: "autor",
      temViewpoint: true,
      temSnapshot: true,
      viewpointGuid: "vp-guid-1",
    });
    const vp = viewpointXml({
      guid: "vp-guid-1",
      guids: ["1a2b3c", "4d5e6f"],
      camera: { position: [10, 20, 30], target: [10, 20, 0] }, // olhando pra baixo (−Z)
    });

    const t = lerTopico(markup, vp)!;
    expect(t.guid).toBe("topic-guid-1");
    expect(t.title).toBe("Título com <tag> & 'aspas'"); // escape → desescape ok
    expect(t.status).toBe("resolvida"); // Resolved → resolvida
    expect(t.snapshotFile).toBe("snapshot.png");
    expect(t.guids).toEqual(["1a2b3c", "4d5e6f"]);
    // Câmera: position preservada; direção do writer era normalize(target-position) = [0,0,-1].
    expect(t.camera!.position).toEqual([10, 20, 30]);
    expect(t.camera!.target[0]).toBeCloseTo(10, 6);
    expect(t.camera!.target[1]).toBeCloseTo(20, 6);
    expect(t.camera!.target[2]).toBeCloseTo(20, 6); // 30 + (-1)*10
  });

  it("markup sem Guid → null (inutilizável)", () => {
    expect(lerTopico("<Markup><Topic><Title>x</Title></Topic></Markup>", null)).toBeNull();
  });

  it("tolera prefixo de namespace nas tags", () => {
    const markup =
      '<bcf:Markup><bcf:Topic Guid="ns-1" TopicStatus="Closed"><bcf:Title>Com NS</bcf:Title></bcf:Topic></bcf:Markup>';
    const t = lerTopico(markup, null)!;
    expect(t.guid).toBe("ns-1");
    expect(t.title).toBe("Com NS");
    expect(t.status).toBe("fechada");
  });

  it("extrai IfcGuids mesmo com atributos extras no Component", () => {
    const vp =
      '<VisualizationInfo><Components><Selection>' +
      '<Component IfcGuid="g1" OriginatingSystem="Revit" />' +
      '<Component AuthoringToolId="42" IfcGuid="g2" />' +
      "</Selection></Components>" +
      "<PerspectiveCamera>" +
      "<CameraViewPoint><X>0</X><Y>0</Y><Z>5</Z></CameraViewPoint>" +
      "<CameraDirection><X>0</X><Y>0</Y><Z>-1</Z></CameraDirection>" +
      "<CameraUpVector><X>0</X><Y>1</Y><Z>0</Z></CameraUpVector>" +
      "</PerspectiveCamera></VisualizationInfo>";
    const markup = '<Markup><Topic Guid="g" TopicStatus="Open"><Title>t</Title></Topic></Markup>';
    const t = lerTopico(markup, vp)!;
    expect(t.guids).toEqual(["g1", "g2"]);
    expect(t.camera!.position).toEqual([0, 0, 5]);
  });
});

describe("comentários do tópico", () => {
  // Formato do BCF 2.1 (Navisworks/BIMcollab): o bloco <Comment Guid> tem dentro o texto em <Comment> sem atributo.
  const markup = `<?xml version="1.0" encoding="UTF-8"?>
<Markup xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Topic Guid="t-1" TopicType="Clash" TopicStatus="Resolved">
    <Title>Duto × viga</Title>
    <CreationDate>2026-12-01T09:00:00Z</CreationDate>
    <CreationAuthor>ana@escritorio.com</CreationAuthor>
    <Description>Duto atravessa a viga V12.</Description>
  </Topic>
  <Comment Guid="c-1">
    <Date>2026-12-02T10:30:00-03:00</Date>
    <Author>bruno@escritorio.com</Author>
    <Comment>Desviar o duto por baixo &amp; subir depois.</Comment>
    <Viewpoint Guid="vp-1" />
  </Comment>
  <Comment Guid="c-2">
    <Date>data ruim</Date>
    <Author>carla</Author>
    <Comment>Feito na R02.</Comment>
    <ModifiedDate>2026-12-05T08:00:00Z</ModifiedDate>
  </Comment>
  <Comment Guid="c-3">
    <Date>2026-12-06T08:00:00Z</Date>
    <Author>só viewpoint</Author>
    <Viewpoint Guid="vp-2" />
  </Comment>
  <Comment Guid="c-1">
    <Date>2026-12-07T08:00:00Z</Date>
    <Author>repetido</Author>
    <Comment>outro texto</Comment>
  </Comment>
  <Viewpoints Guid="vp-1"><Viewpoint>viewpoint.bcfv</Viewpoint></Viewpoints>
</Markup>`;

  it("lê Guid, autor, data (em UTC) e texto; status do tópico vem traduzido", () => {
    const t = lerTopico(markup, null)!;
    expect(t.status).toBe("resolvida");
    expect(t.description).toBe("Duto atravessa a viga V12.");
    expect(t.comentarios[0]).toEqual({
      guid: "c-1",
      autor: "bruno@escritorio.com",
      data: "2026-12-02T13:30:00.000Z",
      texto: "Desviar o duto por baixo & subir depois.",
    });
  });

  it("data ilegível vira null; comentário sem texto e Guid repetido ficam de fora", () => {
    const t = lerTopico(markup, null)!;
    expect(t.comentarios.map((c) => c.guid)).toEqual(["c-1", "c-2"]);
    expect(t.comentarios[1].data).toBeNull();
    expect(t.comentarios[1].texto).toBe("Feito na R02.");
  });

  it("BCF 3.0: comentários dentro de <Comments> e com prefixo de namespace", () => {
    const m3 =
      '<Markup><Topic Guid="t" TopicStatus="Closed"><Title>x</Title>' +
      '<Comments><bcf:Comment Guid="k"><bcf:Date>2026-12-01T00:00:00Z</bcf:Date><bcf:Author>z</bcf:Author>' +
      "<bcf:Comment>ok</bcf:Comment></bcf:Comment></Comments></Topic></Markup>";
    const t = lerTopico(m3, null)!;
    expect(t.status).toBe("fechada");
    expect(t.comentarios).toEqual([{ guid: "k", autor: "z", data: "2026-12-01T00:00:00.000Z", texto: "ok" }]);
  });

  it("texto longo é cortado no limite", () => {
    const longo = "a".repeat(MAX_TEXTO_COMENTARIO + 50);
    const c = comentariosDoMarkup(`<Comment Guid="x"><Date>2026-12-01T00:00:00Z</Date><Comment>${longo}</Comment></Comment>`);
    expect(c[0].texto).toHaveLength(MAX_TEXTO_COMENTARIO);
    expect(c[0].texto.endsWith("…")).toBe(true);
    expect(c[0].autor).toBe("");
  });

  it("round-trip: o que o writer exporta volta igual, com o mesmo Guid", () => {
    const xml = markupXml({
      guid: "t-9",
      title: "T",
      description: "",
      status: "fechada",
      creationDate: "2026-12-01T00:00:00Z",
      creationAuthor: "a",
      temViewpoint: true,
      temSnapshot: false,
      viewpointGuid: "vp",
      comentarios: [{ guid: "c-9", data: "2026-12-03T12:00:00.000Z", autor: "Fulano <f@x>", texto: "linha 1\nlinha 2" }],
    });
    const t = lerTopico(xml, null)!;
    expect(t.status).toBe("fechada");
    expect(t.comentarios).toEqual([
      { guid: "c-9", autor: "Fulano <f@x>", data: "2026-12-03T12:00:00.000Z", texto: "linha 1\nlinha 2" },
    ]);
  });
});

describe("comentário com Guid fora do padrão", () => {
  it("fica de fora sem derrubar os outros", () => {
    const longo = "g".repeat(101);
    const c = comentariosDoMarkup(
      `<Comment Guid="${longo}"><Comment>a</Comment></Comment><Comment Guid="ok"><Comment>b</Comment></Comment>`,
    );
    expect(c.map((x) => x.guid)).toEqual(["ok"]);
  });
});

describe("alteradoEm do tópico", () => {
  it("usa o ModifiedDate do Topic; sem ele, o CreationDate", () => {
    const com = '<Markup><Topic Guid="a"><Title>t</Title><CreationDate>2026-12-01T00:00:00Z</CreationDate><ModifiedDate>2026-12-09T10:00:00-03:00</ModifiedDate></Topic></Markup>';
    const sem = '<Markup><Topic Guid="a"><Title>t</Title><CreationDate>2026-12-01T00:00:00Z</CreationDate></Topic></Markup>';
    expect(lerTopico(com, null)!.alteradoEm).toBe("2026-12-09T13:00:00.000Z");
    expect(lerTopico(sem, null)!.alteradoEm).toBe("2026-12-01T00:00:00.000Z");
  });

  it("ignora o ModifiedDate de comentário (2.1 fora do Topic, 3.0 dentro dele)", () => {
    const v21 =
      '<Markup><Topic Guid="a"><Title>t</Title><CreationDate>2026-12-01T00:00:00Z</CreationDate></Topic>' +
      '<Comment Guid="c"><Date>2026-12-02T00:00:00Z</Date><Comment>x</Comment><ModifiedDate>2026-12-30T00:00:00Z</ModifiedDate></Comment></Markup>';
    const v30 =
      '<Markup><Topic Guid="a"><Title>t</Title><CreationDate>2026-12-01T00:00:00Z</CreationDate>' +
      '<Comments><Comment Guid="c"><Comment>x</Comment><ModifiedDate>2026-12-30T00:00:00Z</ModifiedDate></Comment></Comments></Topic></Markup>';
    expect(lerTopico(v21, null)!.alteradoEm).toBe("2026-12-01T00:00:00.000Z");
    expect(lerTopico(v30, null)!.alteradoEm).toBe("2026-12-01T00:00:00.000Z");
  });

  it("o writer exporta a data de status como ModifiedDate e ela volta", () => {
    const xml = markupXml({
      guid: "t", title: "T", description: "", status: "resolvida", creationDate: "2026-12-01T00:00:00Z",
      creationAuthor: "a", modifiedDate: "2026-12-05T12:00:00.000Z", temViewpoint: false, temSnapshot: false, viewpointGuid: "v",
    });
    expect(lerTopico(xml, null)!.alteradoEm).toBe("2026-12-05T12:00:00.000Z");
  });

  it("sem data legível: null", () => {
    expect(lerTopico('<Markup><Topic Guid="a"><Title>t</Title></Topic></Markup>', null)!.alteradoEm).toBeNull();
  });
});
