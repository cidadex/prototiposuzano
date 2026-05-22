export type TipoConjunto = "bitrem" | "tritrem";
export type MapKey = "eletrica" | "estrutural" | "catracas" | "quintaRoda" | "pneumatica" | "borracharia" | "mecanica";

export interface PontoDef {
  id: string;
  label: string;
}

export function getEletricaPoints(tc: TipoConjunto): PontoDef[] {
  const srs = tc === "bitrem" ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const pontos: PontoDef[] = [];
  const sr1Suf = [
    { s: "vigsup-le", l: "Viga Sup. L/E" }, { s: "vigsup-ld", l: "Viga Sup. L/D" },
    { s: "vigam-le",  l: "Viga Amarelo L/E" }, { s: "vigam-ld", l: "Viga Amarelo L/D" },
    { s: "chicote",   l: "Chicote" }, { s: "luzplaca", l: "Luz de Placa" },
    { s: "lanterna-le", l: "Lanterna L/E" }, { s: "lanterna-ld", l: "Lanterna L/D" },
  ];
  const sr2Suf = [
    { s: "chicote", l: "Chicote" }, { s: "vigam-le", l: "Viga Amarelo L/E" },
    { s: "vigam-ld", l: "Viga Amarelo L/D" }, { s: "luzplaca", l: "Luz de Placa" },
    { s: "lanterna-le", l: "Lanterna L/E" }, { s: "lanterna-ld", l: "Lanterna L/D" },
  ];
  const sr3Suf = [
    { s: "vigam-le", l: "Viga Amarelo L/E" }, { s: "vigam-ld", l: "Viga Amarelo L/D" },
    { s: "chicote", l: "Chicote" }, { s: "vigvermelho-le", l: "Viga Vermelho L/E" },
    { s: "vigvermelho-ld", l: "Viga Vermelho L/D" }, { s: "lanterna-le", l: "Lanterna L/E" },
    { s: "lanterna-ld", l: "Lanterna L/D" }, { s: "luzplaca", l: "Luz de Placa" },
    { s: "sirene", l: "Sirene do Ré" },
  ];
  srs.forEach((sr) => {
    const suf = sr === "sr1" ? sr1Suf : sr === "sr2" ? sr2Suf : sr3Suf;
    suf.forEach(({ s, l }) => pontos.push({ id: `ele-${sr}-${s}`, label: `${sr.toUpperCase()} — ${l}` }));
  });
  return pontos;
}

export function getEstruturalPoints(tc: TipoConjunto): PontoDef[] {
  const srs = tc === "bitrem" ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const pontos: PontoDef[] = [];
  pontos.push({ id: "est-malhal-dianteiro", label: "Malhal Dianteiro" });
  const suf = [
    { s: "mesa5roda", l: "Mesa 5ª Roda" }, { s: "protetor-le", l: "Protetor L/E" },
    { s: "protetor-ld", l: "Protetor L/D" }, { s: "base-fueiro", l: "Base e Fueiro" },
    { s: "assoalho", l: "Assoalho" }, { s: "paralama-le", l: "Para-lama/Barro L/E" },
    { s: "chassi", l: "Chassi" }, { s: "paralama-ld", l: "Para-lama/Barro L/D" },
    { s: "parachoque", l: "Para-choque" },
  ];
  srs.forEach((sr) => {
    suf.forEach(({ s, l }) => pontos.push({ id: `est-${sr}-${s}`, label: `${sr.toUpperCase()} — ${l}` }));
    if (sr === "sr3") pontos.push({ id: "est-sr3-placa", label: "SR3 — Placa Veículo Longo" });
  });
  pontos.push({ id: "est-malhal-traseiro", label: "Malhal Traseiro" });
  pontos.push({ id: "est-placa-veiculo", label: "Placa do Veículo Conj." });
  return pontos;
}

export function getCatracasPoints(tc: TipoConjunto): PontoDef[] {
  const srs = tc === "bitrem" ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const pontos: PontoDef[] = [];
  srs.forEach((sr, idx) => {
    [1, 2, 3, 4].forEach((n) => {
      const g = idx * 4 + n;
      pontos.push({ id: `catr-${sr}-l${n}`, label: `Catraca Esq. ${g}` });
      pontos.push({ id: `catr-${sr}-r${n}`, label: `Catraca Dir. ${g}` });
    });
  });
  return pontos;
}

export function getQuintaRodaPoints(tc: TipoConjunto): PontoDef[] {
  if (tc === "bitrem") {
    return [
      { id: "qr-sr1-frente", label: "SR1 — Ponto Frente" },
      { id: "qr-sr1-tras",   label: "SR1 — 5ª Roda" },
      { id: "qr-sr2-frente", label: "SR2 — Ponto Frente" },
    ];
  }
  return [
    { id: "qr-sr1-frente", label: "SR1 — Ponto Frente" }, { id: "qr-sr1-tras", label: "SR1 — 5ª Roda" },
    { id: "qr-sr2-frente", label: "SR2 — Ponto Frente" }, { id: "qr-sr2-tras", label: "SR2 — 5ª Roda" },
    { id: "qr-sr3-frente", label: "SR3 — Ponto Frente" },
  ];
}

export function getPneumaticaPoints(tc: TipoConjunto): PontoDef[] {
  const srCount = tc === "bitrem" ? 2 : 3;
  const pontos: PontoDef[] = [];
  for (let i = 0; i < srCount; i++) {
    pontos.push({ id: `pneu-sr${i + 1}-dreno1`, label: `SR${i + 1} — Dreno 1` });
    pontos.push({ id: `pneu-sr${i + 1}-dreno2`, label: `SR${i + 1} — Dreno 2` });
  }
  for (let r = 1; r <= 12; r++) pontos.push({ id: `pneu-rodado-${r}`, label: `Rodado ${r}` });
  return pontos;
}

export function getBorrachariaPoints(tc: TipoConjunto): PontoDef[] {
  const isBitrem = tc === "bitrem";
  const axle = isBitrem ? 3 : 2;
  const srs = isBitrem ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const totalL = axle * srs.length;
  const pontos: PontoDef[] = [];
  srs.forEach((sr, sIdx) => {
    for (let a = 0; a < axle; a++) {
      const ln = sIdx * axle + a + 1;
      const rn = totalL + (srs.length - 1 - sIdx) * axle + (axle - a);
      pontos.push({ id: `${sr}-e${a + 1}-esq`, label: `Pneu ${ln} (${sr.toUpperCase()} E${a + 1} Esq.)` });
      pontos.push({ id: `${sr}-e${a + 1}-dir`, label: `Pneu ${rn} (${sr.toUpperCase()} E${a + 1} Dir.)` });
    }
  });
  return pontos;
}

export function getMecanicaPoints(tc: TipoConjunto): PontoDef[] {
  const isBitrem = tc === "bitrem";
  const axle = isBitrem ? 3 : 2;
  const srs = isBitrem ? ["sr1", "sr2"] : ["sr1", "sr2", "sr3"];
  const totalL = axle * srs.length;
  const pontos: PontoDef[] = [];
  srs.forEach((sr, sIdx) => {
    for (let a = 0; a < axle; a++) {
      const ln = sIdx * axle + a + 1;
      const rn = totalL + (srs.length - 1 - sIdx) * axle + (axle - a);
      pontos.push({ id: `${sr}-p${a + 1}-esq`, label: `Mecânica ${ln} (${sr.toUpperCase()} E${a + 1} Esq.)` });
      pontos.push({ id: `${sr}-p${a + 1}-dir`, label: `Mecânica ${rn} (${sr.toUpperCase()} E${a + 1} Dir.)` });
    }
  });
  return pontos;
}

export function getPointsForMap(key: MapKey, tc: TipoConjunto): PontoDef[] {
  switch (key) {
    case "eletrica":    return getEletricaPoints(tc);
    case "estrutural":  return getEstruturalPoints(tc);
    case "catracas":    return getCatracasPoints(tc);
    case "quintaRoda":  return getQuintaRodaPoints(tc);
    case "pneumatica":  return getPneumaticaPoints(tc);
    case "borracharia": return getBorrachariaPoints(tc);
    case "mecanica":    return getMecanicaPoints(tc);
  }
}

export const MAP_CONFIG: { key: MapKey; label: string }[] = [
  { key: "eletrica",    label: "Elétrica" },
  { key: "estrutural",  label: "Estrutural" },
  { key: "catracas",    label: "Catracas" },
  { key: "quintaRoda",  label: "5ª Roda" },
  { key: "pneumatica",  label: "Pneumática" },
  { key: "borracharia", label: "Borracharia" },
  { key: "mecanica",    label: "Mecânica" },
];

// Itens adicionais pré-definidos por categoria — mesma lista usada na Corretiva
export const ITENS_ADICIONAIS_POR_CATEGORIA: Record<MapKey, string[]> = {
  estrutural:  ["Acabamento frontal", "Protetor", "Braço do protetor", "Base de fueiro", "Algema", "Paralama", "Parabarro", "Suporte paralama", "Suporte parabarro", "Parachoque", "Assoalho", "Chassi", "Travessa do chassi", "Mesa 5ª roda", "Malhal", "Placa veículo longo", "Coluna", "Braço do malhal", "Outros"],
  eletrica:    ["Espiral catraca", "Espiral ABS", "Espiral sistema", "Chicote", "Conector 2 vias", "Conector 5 vias", "Conector 7 vias", "Tomada catraca", "Tomada ABS", "Tomada serviço", "Luz de placa", "Sirene de ré", "Vigia", "Outros"],
  borracharia: ["Estepe", "Roda", "Pneu", "Suporte de estepe", "Outros"],
  catracas:    ["Catraca", "Spider", "Pistão", "Gancho", "Outros"],
  quintaRoda:  ["Pino-rei", "5ª Roda", "Parafuso de fixação", "Gavião", "Ferradura", "Bala", "Mola", "Gancho", "Outros"],
  mecanica:    ["Rodado", "Cubo", "Tambor", "Conjunto do eixo S", "Prisioneiro de roda", "Junta do cubo", "Outros"],
  pneumatica:  ["Dreno", "Cuica", "Válvulas", "Bexigão", "Bexiguinha", "Espiral pneumático", "Mangueira de ar", "Outros"],
};

// Gera o pontoId para um item adicional dentro de uma categoria
export function adicionalId(mapKey: MapKey, item: string): string {
  return `adicional-${mapKey}-${item.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, "")}`;
}
