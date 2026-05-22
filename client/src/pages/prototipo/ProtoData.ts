export const EMPRESA = "Suzano S.A.";

export const TRANSPORTADORAS = [
  "TransLog Norte",
  "Velox Transportes",
  "Rotas do Sul",
  "Maxlog Frotas",
  "Aliança Cargas",
];

export type OSStatus = "abertura" | "diagnostico" | "manutencao" | "qualidade" | "laudo" | "finalizada";
export type ItemAcao = "ok" | "trocar" | "ajustar" | "soldar" | "";

export interface ProtoOSItem {
  id: number;
  categoria: string;
  pontoId: string;
  descricao: string;
  acao: ItemAcao;
  executado: boolean;
  aprovado: boolean;
  tempoEstimado: number;
  observacao: string;
}

export interface ProtoOS {
  id: number;
  numero: string;
  placa1: string;
  placa2: string;
  placa3: string;
  transportadora: string;
  status: OSStatus;
  tipo: string;
  observacao: string;
  dataCriacao: Date;
  itens: ProtoOSItem[];
}

export interface ProtoAgendamento {
  id: number;
  placa1: string;
  placa2: string;
  placa3: string;
  transportadora: string;
  intervalo: "20H" | "40H" | "60H" | "80H";
  dataAgendada: string;
  horaAgendada: string;
  status: "agendada" | "execucao" | "qualidade" | "concluida";
  itensExecutados: number;
  totalItens: number;
}

let _nextId = 1;
export function nextId() { return _nextId++; }

const makeItem = (id: number, cat: string, pontoId: string, descricao: string): ProtoOSItem => ({
  id, categoria: cat, pontoId, descricao,
  acao: "", executado: false, aprovado: false,
  tempoEstimado: 0, observacao: "",
});

export const MOCK_OS_LIST: ProtoOS[] = [
  {
    id: 1,
    numero: "OS-2025-001",
    placa1: "ABD-1234",
    placa2: "EFG-5678",
    placa3: "HIJ-9012",
    transportadora: "TransLog Norte",
    status: "manutencao",
    tipo: "Corretiva",
    observacao: "Pneu traseiro furado e catraca travada",
    dataCriacao: new Date("2025-05-15T08:30:00"),
    itens: [
      { ...makeItem(1, "borracharia", "sr1-e2-esq", "Pneu 2 L/E"), acao: "trocar", tempoEstimado: 45 },
      { ...makeItem(2, "catracas", "catr-sr1-l2", "Catraca Esq. 2"), acao: "ajustar", tempoEstimado: 30 },
      { ...makeItem(3, "catracas", "catr-sr1-r3", "Catraca Dir. 3"), acao: "trocar", tempoEstimado: 30, executado: true },
    ],
  },
  {
    id: 2,
    numero: "OS-2025-002",
    placa1: "KLM-3456",
    placa2: "NOP-7890",
    placa3: "QRS-1234",
    transportadora: "Velox Transportes",
    status: "diagnostico",
    tipo: "Corretiva",
    observacao: "Luz de placa apagada e lanterna quebrada",
    dataCriacao: new Date("2025-05-15T09:15:00"),
    itens: [],
  },
  {
    id: 3,
    numero: "OS-2025-003",
    placa1: "TUV-5678",
    placa2: "WXY-9012",
    placa3: "ZAB-3456",
    transportadora: "Rotas do Sul",
    status: "qualidade",
    tipo: "Corretiva",
    observacao: "Revisão geral pós-viagem longa",
    dataCriacao: new Date("2025-05-14T14:00:00"),
    itens: [
      { ...makeItem(10, "eletrica", "ele-sr1-luzplaca", "Luz de Placa SR1"), acao: "trocar", tempoEstimado: 20, executado: true },
      { ...makeItem(11, "estrutural", "est-sr2-paralama-le", "Para-lama L/E SR2"), acao: "ajustar", tempoEstimado: 40, executado: true },
    ],
  },
  {
    id: 4,
    numero: "OS-2025-004",
    placa1: "CDE-7890",
    placa2: "FGH-1234",
    placa3: "IJK-5678",
    transportadora: "Maxlog Frotas",
    status: "finalizada",
    tipo: "Corretiva",
    observacao: "Troca de pneus programada",
    dataCriacao: new Date("2025-05-14T07:00:00"),
    itens: [
      { ...makeItem(20, "borracharia", "sr3-e1-esq", "Pneu 5 L/E"), acao: "trocar", tempoEstimado: 45, executado: true, aprovado: true },
      { ...makeItem(21, "borracharia", "sr3-e1-dir", "Pneu 8 L/D"), acao: "trocar", tempoEstimado: 45, executado: true, aprovado: true },
    ],
  },
];

export const MOCK_AGENDAMENTOS: ProtoAgendamento[] = [
  {
    id: 1,
    placa1: "LMN-1111",
    placa2: "OPQ-2222",
    placa3: "RST-3333",
    transportadora: "TransLog Norte",
    intervalo: "20H",
    dataAgendada: "15/05/2025",
    horaAgendada: "08:00",
    status: "agendada",
    itensExecutados: 0,
    totalItens: 24,
  },
  {
    id: 2,
    placa1: "UVW-4444",
    placa2: "XYZ-5555",
    placa3: "ABC-6666",
    transportadora: "Velox Transportes",
    intervalo: "40H",
    dataAgendada: "15/05/2025",
    horaAgendada: "10:30",
    status: "execucao",
    itensExecutados: 18,
    totalItens: 36,
  },
  {
    id: 3,
    placa1: "DEF-7777",
    placa2: "GHI-8888",
    placa3: "JKL-9999",
    transportadora: "Rotas do Sul",
    intervalo: "60H",
    dataAgendada: "14/05/2025",
    horaAgendada: "14:00",
    status: "qualidade",
    itensExecutados: 42,
    totalItens: 42,
  },
  {
    id: 4,
    placa1: "MNO-0001",
    placa2: "PQR-0002",
    placa3: "STU-0003",
    transportadora: "Maxlog Frotas",
    intervalo: "80H",
    dataAgendada: "13/05/2025",
    horaAgendada: "06:00",
    status: "concluida",
    itensExecutados: 56,
    totalItens: 56,
  },
];

export const CATEGORIAS = [
  { id: "borracharia", label: "Pneus e Rodas" },
  { id: "mecanica", label: "Mecânica" },
  { id: "eletrica", label: "Elétrica" },
  { id: "estrutural", label: "Estrutural" },
  { id: "catracas", label: "Catracas" },
  { id: "quintaRoda", label: "5ª Roda" },
  { id: "pneumatica", label: "Pneumática" },
];

export const MAP_POINTS: Record<string, { id: string; label: string; sr: string }[]> = {
  borracharia: [
    { id: "sr1-e1-esq", label: "Pneu 1 L/E", sr: "SR1" },
    { id: "sr1-e2-esq", label: "Pneu 2 L/E", sr: "SR1" },
    { id: "sr1-e1-dir", label: "Pneu 12 L/D", sr: "SR1" },
    { id: "sr1-e2-dir", label: "Pneu 11 L/D", sr: "SR1" },
    { id: "sr1-estepe", label: "Estepe SR1", sr: "SR1" },
    { id: "sr2-e1-esq", label: "Pneu 3 L/E", sr: "SR2" },
    { id: "sr2-e2-esq", label: "Pneu 4 L/E", sr: "SR2" },
    { id: "sr2-e1-dir", label: "Pneu 10 L/D", sr: "SR2" },
    { id: "sr2-e2-dir", label: "Pneu 9 L/D", sr: "SR2" },
    { id: "sr2-estepe", label: "Estepe SR2", sr: "SR2" },
    { id: "sr3-e1-esq", label: "Pneu 5 L/E", sr: "SR3" },
    { id: "sr3-e2-esq", label: "Pneu 6 L/E", sr: "SR3" },
    { id: "sr3-e1-dir", label: "Pneu 8 L/D", sr: "SR3" },
    { id: "sr3-e2-dir", label: "Pneu 7 L/D", sr: "SR3" },
    { id: "sr3-estepe", label: "Estepe SR3", sr: "SR3" },
  ],
  mecanica: [
    { id: "sr1-p1-esq", label: "Eixo 1 L/E", sr: "SR1" },
    { id: "sr1-p1-dir", label: "Eixo 1 L/D", sr: "SR1" },
    { id: "sr1-p2-esq", label: "Eixo 2 L/E", sr: "SR1" },
    { id: "sr1-p2-dir", label: "Eixo 2 L/D", sr: "SR1" },
    { id: "sr2-p1-esq", label: "Eixo 1 L/E", sr: "SR2" },
    { id: "sr2-p1-dir", label: "Eixo 1 L/D", sr: "SR2" },
    { id: "sr2-p2-esq", label: "Eixo 2 L/E", sr: "SR2" },
    { id: "sr2-p2-dir", label: "Eixo 2 L/D", sr: "SR2" },
    { id: "sr3-p1-esq", label: "Eixo 1 L/E", sr: "SR3" },
    { id: "sr3-p1-dir", label: "Eixo 1 L/D", sr: "SR3" },
    { id: "sr3-p2-esq", label: "Eixo 2 L/E", sr: "SR3" },
    { id: "sr3-p2-dir", label: "Eixo 2 L/D", sr: "SR3" },
  ],
  eletrica: [
    { id: "ele-conexao-cav-sr1", label: "Conexão Cav→SR1", sr: "Geral" },
    { id: "ele-sr1-chicote", label: "Chicote SR1", sr: "SR1" },
    { id: "ele-sr1-luzplaca", label: "Luz de Placa", sr: "SR1" },
    { id: "ele-sr1-lanterna-le", label: "Lanterna L/E", sr: "SR1" },
    { id: "ele-sr1-lanterna-ld", label: "Lanterna L/D", sr: "SR1" },
    { id: "ele-sr1-vigsup-le", label: "Vigia Sup. L/E", sr: "SR1" },
    { id: "ele-sr1-vigsup-ld", label: "Vigia Sup. L/D", sr: "SR1" },
    { id: "ele-sr2-chicote", label: "Chicote SR2", sr: "SR2" },
    { id: "ele-sr2-luzplaca", label: "Luz de Placa", sr: "SR2" },
    { id: "ele-sr2-lanterna-le", label: "Lanterna L/E", sr: "SR2" },
    { id: "ele-sr2-lanterna-ld", label: "Lanterna L/D", sr: "SR2" },
    { id: "ele-sr3-chicote", label: "Chicote SR3", sr: "SR3" },
    { id: "ele-sr3-luzplaca", label: "Luz de Placa", sr: "SR3" },
    { id: "ele-sr3-lanterna-le", label: "Lanterna L/E", sr: "SR3" },
    { id: "ele-sr3-lanterna-ld", label: "Lanterna L/D", sr: "SR3" },
    { id: "ele-sr3-sirene", label: "Sirene Ré", sr: "SR3" },
  ],
  estrutural: [
    { id: "est-malhal-dianteiro", label: "Malhal Dianteiro", sr: "Geral" },
    { id: "est-malhal-traseiro", label: "Malhal Traseiro", sr: "Geral" },
    { id: "est-placa-veiculo", label: "Placa Veículo Longo", sr: "Geral" },
    { id: "est-sr1-mesa5roda", label: "Mesa 5ª Roda", sr: "SR1" },
    { id: "est-sr1-protetor-le", label: "Protetor L/E", sr: "SR1" },
    { id: "est-sr1-protetor-ld", label: "Protetor L/D", sr: "SR1" },
    { id: "est-sr1-chassi", label: "Chassi", sr: "SR1" },
    { id: "est-sr1-paralama-le", label: "Para-lama L/E", sr: "SR1" },
    { id: "est-sr1-paralama-ld", label: "Para-lama L/D", sr: "SR1" },
    { id: "est-sr1-assoalho", label: "Assoalho", sr: "SR1" },
    { id: "est-sr1-parachoque", label: "Para-choque", sr: "SR1" },
    { id: "est-sr2-protetor-le", label: "Protetor L/E", sr: "SR2" },
    { id: "est-sr2-protetor-ld", label: "Protetor L/D", sr: "SR2" },
    { id: "est-sr2-chassi", label: "Chassi", sr: "SR2" },
    { id: "est-sr2-paralama-le", label: "Para-lama L/E", sr: "SR2" },
    { id: "est-sr2-paralama-ld", label: "Para-lama L/D", sr: "SR2" },
    { id: "est-sr2-assoalho", label: "Assoalho", sr: "SR2" },
    { id: "est-sr3-protetor-le", label: "Protetor L/E", sr: "SR3" },
    { id: "est-sr3-protetor-ld", label: "Protetor L/D", sr: "SR3" },
    { id: "est-sr3-chassi", label: "Chassi", sr: "SR3" },
    { id: "est-sr3-paralama-le", label: "Para-lama L/E", sr: "SR3" },
    { id: "est-sr3-paralama-ld", label: "Para-lama L/D", sr: "SR3" },
    { id: "est-sr3-assoalho", label: "Assoalho", sr: "SR3" },
    { id: "est-sr3-parachoque", label: "Para-choque", sr: "SR3" },
  ],
  catracas: [
    { id: "catr-sr1-l1", label: "Catr. Esq. 1", sr: "SR1" },
    { id: "catr-sr1-l2", label: "Catr. Esq. 2", sr: "SR1" },
    { id: "catr-sr1-l3", label: "Catr. Esq. 3", sr: "SR1" },
    { id: "catr-sr1-l4", label: "Catr. Esq. 4", sr: "SR1" },
    { id: "catr-sr1-r1", label: "Catr. Dir. 1", sr: "SR1" },
    { id: "catr-sr1-r2", label: "Catr. Dir. 2", sr: "SR1" },
    { id: "catr-sr1-r3", label: "Catr. Dir. 3", sr: "SR1" },
    { id: "catr-sr1-r4", label: "Catr. Dir. 4", sr: "SR1" },
    { id: "catr-sr2-l1", label: "Catr. Esq. 1", sr: "SR2" },
    { id: "catr-sr2-l2", label: "Catr. Esq. 2", sr: "SR2" },
    { id: "catr-sr2-l3", label: "Catr. Esq. 3", sr: "SR2" },
    { id: "catr-sr2-l4", label: "Catr. Esq. 4", sr: "SR2" },
    { id: "catr-sr2-r1", label: "Catr. Dir. 1", sr: "SR2" },
    { id: "catr-sr2-r2", label: "Catr. Dir. 2", sr: "SR2" },
    { id: "catr-sr2-r3", label: "Catr. Dir. 3", sr: "SR2" },
    { id: "catr-sr2-r4", label: "Catr. Dir. 4", sr: "SR2" },
    { id: "catr-sr3-l1", label: "Catr. Esq. 1", sr: "SR3" },
    { id: "catr-sr3-l2", label: "Catr. Esq. 2", sr: "SR3" },
    { id: "catr-sr3-l3", label: "Catr. Esq. 3", sr: "SR3" },
    { id: "catr-sr3-l4", label: "Catr. Esq. 4", sr: "SR3" },
    { id: "catr-sr3-r1", label: "Catr. Dir. 1", sr: "SR3" },
    { id: "catr-sr3-r2", label: "Catr. Dir. 2", sr: "SR3" },
    { id: "catr-sr3-r3", label: "Catr. Dir. 3", sr: "SR3" },
    { id: "catr-sr3-r4", label: "Catr. Dir. 4", sr: "SR3" },
  ],
  quintaRoda: [
    { id: "qr-sr1-frente", label: "Pino-Rei SR1", sr: "SR1" },
    { id: "qr-sr1-tras", label: "5ª Roda SR1", sr: "SR1" },
    { id: "qr-sr2-frente", label: "Pino-Rei SR2", sr: "SR2" },
    { id: "qr-sr2-tras", label: "5ª Roda SR2", sr: "SR2" },
    { id: "qr-sr3-frente", label: "Pino-Rei SR3", sr: "SR3" },
    { id: "qr-sr3-tras", label: "5ª Roda SR3", sr: "SR3" },
  ],
  pneumatica: [
    { id: "pneu-sr1-dreno1", label: "Dreno 1 SR1", sr: "SR1" },
    { id: "pneu-sr1-dreno2", label: "Dreno 2 SR1", sr: "SR1" },
    { id: "pneu-sr2-dreno1", label: "Dreno 1 SR2", sr: "SR2" },
    { id: "pneu-sr2-dreno2", label: "Dreno 2 SR2", sr: "SR2" },
    { id: "pneu-sr3-dreno1", label: "Dreno 1 SR3", sr: "SR3" },
    { id: "pneu-sr3-dreno2", label: "Dreno 2 SR3", sr: "SR3" },
    { id: "pneu-rodado-1", label: "Rodado 1", sr: "Geral" },
    { id: "pneu-rodado-2", label: "Rodado 2", sr: "Geral" },
    { id: "pneu-rodado-3", label: "Rodado 3", sr: "Geral" },
  ],
};

export function formatDate(d: Date) {
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
export function formatTime(d: Date) {
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export const STATUS_INFO: Record<OSStatus, { label: string; color: string; bg: string }> = {
  abertura:     { label: "Abertura",   color: "text-sky-400",    bg: "bg-sky-500/10 border-sky-500/30" },
  diagnostico:  { label: "Diagnóstico", color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/30" },
  manutencao:   { label: "Manutenção", color: "text-amber-400",  bg: "bg-amber-500/10 border-amber-500/30" },
  qualidade:    { label: "Qualidade",  color: "text-blue-400",   bg: "bg-blue-500/10 border-blue-500/30" },
  laudo:        { label: "Laudo",      color: "text-teal-400",   bg: "bg-teal-500/10 border-teal-500/30" },
  finalizada:   { label: "Finalizada", color: "text-green-400",  bg: "bg-green-500/10 border-green-500/30" },
};
