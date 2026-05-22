import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, serial, integer, bigint, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const funcionarios = pgTable("funcionarios", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  pin: varchar("pin", { length: 4 }).notNull().unique(),
  cargo: text("cargo").notNull(),
  permNovaOs: boolean("perm_nova_os").notNull().default(false),
  permDiagnostico: boolean("perm_diagnostico").notNull().default(false),
  permManutencao: boolean("perm_manutencao").notNull().default(false),
  permQualidade: boolean("perm_qualidade").notNull().default(false),
  permAguardandoPeca: boolean("perm_aguardando_peca").notNull().default(false),
  permAguardandoAprovacao: boolean("perm_aguardando_aprovacao").notNull().default(false),
  permAcompanharOs: boolean("perm_acompanhar_os").notNull().default(false),
  permLaudoTecnico: boolean("perm_laudo_tecnico").notNull().default(false),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertFuncionarioSchema = createInsertSchema(funcionarios).omit({
  id: true,
});

export type InsertFuncionario = z.infer<typeof insertFuncionarioSchema>;
export type Funcionario = typeof funcionarios.$inferSelect;

export const ordensServico = pgTable("ordens_servico", {
  id: serial("id").primaryKey(),
  numero: integer("numero").notNull().unique(),
  placa: varchar("placa", { length: 10 }).notNull(),
  conjunto: text("conjunto").notNull(),
  empresa: text("empresa").notNull(),
  transportadora: text("transportadora").notNull(),
  responsavel: text("responsavel").notNull(),
  status: text("status").notNull().default("diagnostico"),
  codigoAcesso: varchar("codigo_acesso", { length: 10 }).notNull(),
  dataCriacao: timestamp("data_criacao").notNull().defaultNow(),
  responsavelDiagnosticoId: integer("responsavel_diagnostico_id"),
  responsavelDiagnosticoNome: text("responsavel_diagnostico_nome"),
  responsavelDiagnosticoIp: text("responsavel_diagnostico_ip"),
  inicioDiagnostico: timestamp("inicio_diagnostico"),
  fimDiagnostico: timestamp("fim_diagnostico"),
  responsavelManutencaoId: integer("responsavel_manutencao_id"),
  responsavelManutencaoNome: text("responsavel_manutencao_nome"),
  responsavelManutencaoIp: text("responsavel_manutencao_ip"),
  inicioManutencao: timestamp("inicio_manutencao"),
  fimManutencao: timestamp("fim_manutencao"),
  responsavelQualidadeId: integer("responsavel_qualidade_id"),
  responsavelQualidadeNome: text("responsavel_qualidade_nome"),
  responsavelQualidadeIp: text("responsavel_qualidade_ip"),
  observacaoGeralQualidade: text("observacao_geral_qualidade"),
  laudoTecnico: text("laudo_tecnico"),
  causaManutencao: text("causa_manutencao"),
  dataFinalizacao: timestamp("data_finalizacao"),
  tempoRetrabalho: integer("tempo_retrabalho").default(0),
  tipoConjunto: text("tipo_conjunto"),
  placa2: varchar("placa2", { length: 10 }),
  placa3: varchar("placa3", { length: 10 }),
  rodas: text("rodas"),
  mecanica: text("mecanica"),
  catracas: text("catracas"),
});

export const insertOSSchema = createInsertSchema(ordensServico).omit({
  id: true,
  dataCriacao: true,
});

export type InsertOS = z.infer<typeof insertOSSchema>;
export type OrdemServico = typeof ordensServico.$inferSelect;

export const osItens = pgTable("os_itens", {
  id: serial("id").primaryKey(),
  osId: integer("os_id").notNull(),
  categoria: text("categoria").notNull(),
  descricao: text("descricao").notNull(),
  item: text("item"),
  descricaoCustom: text("descricao_custom"),
  tempoEstimado: integer("tempo_estimado"),
  acao: text("acao"),
  observacao: text("observacao"),
  inicioTimer: bigint("inicio_timer", { mode: "number" }),
  timerPausado: boolean("timer_pausado").default(false),
  inicioPausa: timestamp("inicio_pausa"),
  totalPausa: integer("total_pausa").default(0),
  pecaSolicitada: text("peca_solicitada"),
  aguardandoPeca: boolean("aguardando_peca").default(false),
  inicioAguardandoPeca: bigint("inicio_aguardando_peca", { mode: "number" }),
  tempoExecutadoAntesAguardarPeca: integer("tempo_executado_antes_aguardar_peca"),
  tempoTotalAguardandoPeca: integer("tempo_total_aguardando_peca"),
  aguardandoAprovacao: boolean("aguardando_aprovacao").default(false),
  inicioAguardandoAprovacao: bigint("inicio_aguardando_aprovacao", { mode: "number" }),
  tempoExecutadoAntesAguardarAprovacao: integer("tempo_executado_antes_aguardar_aprovacao"),
  tempoTotalAguardandoAprovacao: integer("tempo_total_aguardando_aprovacao"),
  motivoAprovacao: text("motivo_aprovacao"),
  observacaoQualidade: text("observacao_qualidade"),
  fotoUrl: text("foto_url"),
  fotoDiagnostico: text("foto_diagnostico"),
  fotoManutencao: text("foto_manutencao"),
  fotoQualidade: text("foto_qualidade"),
  executado: boolean("executado").default(false),
  executadoPorId: integer("executado_por_id"),
  executadoPorNome: text("executado_por_nome"),
  executadoPorIp: text("executado_por_ip"),
});

export const insertOSItemSchema = createInsertSchema(osItens).omit({
  id: true,
});

export type InsertOSItem = z.infer<typeof insertOSItemSchema>;
export type OSItem = typeof osItens.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const empresas = pgTable("empresas", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull().unique(),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertEmpresaSchema = createInsertSchema(empresas).omit({ id: true });
export type InsertEmpresa = z.infer<typeof insertEmpresaSchema>;
export type Empresa = typeof empresas.$inferSelect;

export const whatsappDestinatarios = pgTable("whatsapp_destinatarios", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  telefone: text("telefone").notNull(),
  empresa: text("empresa"),
  cargo: text("cargo"),
  notificarEntrada: boolean("notificar_entrada").notNull().default(true),
  notificarSaida: boolean("notificar_saida").notNull().default(true),
  ativo: boolean("ativo").notNull().default(true),
  observacao: text("observacao"),
  dataCadastro: timestamp("data_cadastro").notNull().defaultNow(),
});

export const insertWhatsappDestinatarioSchema = createInsertSchema(whatsappDestinatarios).omit({
  id: true,
  dataCadastro: true,
});
export type InsertWhatsappDestinatario = z.infer<typeof insertWhatsappDestinatarioSchema>;
export type WhatsappDestinatario = typeof whatsappDestinatarios.$inferSelect;

export const whatsappLogs = pgTable("whatsapp_logs", {
  id: serial("id").primaryKey(),
  osId: integer("os_id"),
  osNumero: integer("os_numero"),
  placa: varchar("placa", { length: 10 }),
  evento: text("evento").notNull(),
  destinatarioTelefone: text("destinatario_telefone").notNull(),
  destinatarioNome: text("destinatario_nome"),
  mensagem: text("mensagem").notNull(),
  status: text("status").notNull(),
  erro: text("erro"),
  dataEnvio: timestamp("data_envio").notNull().defaultNow(),
});

export const insertWhatsappLogSchema = createInsertSchema(whatsappLogs).omit({
  id: true,
  dataEnvio: true,
});
export type InsertWhatsappLog = z.infer<typeof insertWhatsappLogSchema>;
export type WhatsappLog = typeof whatsappLogs.$inferSelect;

export const transportadoras = pgTable("transportadoras", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull().unique(),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertTransportadoraSchema = createInsertSchema(transportadoras).omit({ id: true });
export type InsertTransportadora = z.infer<typeof insertTransportadoraSchema>;
export type Transportadora = typeof transportadoras.$inferSelect;

export const veiculos = pgTable("veiculos", {
  id: serial("id").primaryKey(),
  placa: varchar("placa", { length: 10 }).notNull().unique(),
  tipo: text("tipo").notNull(),
  empresa: text("empresa").notNull(),
  transportadora: text("transportadora").notNull().default(""),
  status: text("status").notNull().default("Em Operação"),
  ultimaManutencao: timestamp("ultima_manutencao"),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertVeiculoSchema = createInsertSchema(veiculos).omit({ id: true });
export type InsertVeiculo = z.infer<typeof insertVeiculoSchema>;
export type Veiculo = typeof veiculos.$inferSelect;

// Agendamentos de manutenção preventiva
export const agendamentosPreventiva = pgTable("agendamentos_preventiva", {
  id: serial("id").primaryKey(),
  placa: varchar("placa", { length: 10 }).notNull(),
  placa2: varchar("placa2", { length: 10 }),
  placa3: varchar("placa3", { length: 10 }),
  nomeConjunto: text("nome_conjunto").notNull().default(""),
  tipoConjunto: text("tipo_conjunto").notNull(),
  empresa: text("empresa").notNull(),
  transportadora: text("transportadora").notNull().default(""),
  comTermac: boolean("com_termac").notNull().default(false),
  intervalo: text("intervalo").notNull(),
  dataAgendada: text("data_agendada").notNull(),
  horaAgendada: text("hora_agendada").notNull(),
  status: text("status").notNull().default("Agendada"),
  inicioExecucao: bigint("inicio_execucao", { mode: "number" }),
  fimExecucao: bigint("fim_execucao", { mode: "number" }),
  qualidadePorNome: text("qualidade_por_nome"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAgendamentoPreventivaSchema = createInsertSchema(agendamentosPreventiva).omit({
  id: true,
  createdAt: true,
});
export type InsertAgendamentoPreventiva = z.infer<typeof insertAgendamentoPreventivaSchema>;
export type AgendamentoPreventiva = typeof agendamentosPreventiva.$inferSelect;

// Itens de execução de preventiva (rastreia cada item executado/aprovado)
export const preventivaItens = pgTable("preventiva_itens", {
  id: serial("id").primaryKey(),
  agendamentoId: integer("agendamento_id").notNull(),
  pontoId: text("ponto_id").notNull(),
  label: text("label").notNull(),
  mapa: text("mapa").notNull(),
  acao: text("acao"),
  observacao: text("observacao"),
  tempo: integer("tempo"),
  executado: boolean("executado").notNull().default(false),
  executadoPorNome: text("executado_por_nome"),
  observacaoExecucao: text("observacao_execucao"),
  aprovado: boolean("aprovado"),
  aprovadoPorNome: text("aprovado_por_nome"),
  observacaoQualidade: text("observacao_qualidade"),
  reprovado: boolean("reprovado").notNull().default(false),
  aguardandoPeca: boolean("aguardando_peca").default(false),
  descricaoPeca: text("descricao_peca"),
  aguardandoAutorizacao: boolean("aguardando_autorizacao").default(false),
  motivoAutorizacao: text("motivo_autorizacao"),
  inicioTimer: bigint("inicio_timer", { mode: "number" }),
  timerPausado: boolean("timer_pausado").default(false),
  inicioPausa: bigint("inicio_pausa", { mode: "number" }),
  totalPausa: integer("total_pausa").default(0),
});

export const insertPreventivaItemSchema = createInsertSchema(preventivaItens).omit({ id: true });
export type InsertPreventivaItem = z.infer<typeof insertPreventivaItemSchema>;
export type PreventivaItem = typeof preventivaItens.$inferSelect;

// Histórico de execuções de itens (para rastrear retrabalhos)
export const osItemHistorico = pgTable("os_item_historico", {
  id: serial("id").primaryKey(),
  osItemId: integer("os_item_id").notNull(),
  osId: integer("os_id").notNull(),
  tipo: text("tipo").notNull(), // "execucao", "qualidade", "solicitacao_aprovacao", "aprovacao"
  executadoPorId: integer("executado_por_id"),
  executadoPorNome: text("executado_por_nome"),
  executadoPorIp: text("executado_por_ip"),
  tempoGasto: integer("tempo_gasto"), // em segundos
  inicioTimer: bigint("inicio_timer", { mode: "number" }),
  fimTimer: bigint("fim_timer", { mode: "number" }),
  resultado: text("resultado"), // "conforme", "nao_conforme" (para qualidade)
  observacao: text("observacao"),
  dataRegistro: timestamp("data_registro").notNull().defaultNow(),
});

export const insertOSItemHistoricoSchema = createInsertSchema(osItemHistorico).omit({
  id: true,
  dataRegistro: true,
});

export type InsertOSItemHistorico = z.infer<typeof insertOSItemHistoricoSchema>;
export type OSItemHistorico = typeof osItemHistorico.$inferSelect;

// Conjuntos de placas — entidade persistente de conjunto de semirreboques
export const conjuntos = pgTable("conjuntos", {
  id: serial("id").primaryKey(),
  placa1: varchar("placa1", { length: 10 }).notNull(),
  placa2: varchar("placa2", { length: 10 }).notNull(),
  placa3: varchar("placa3", { length: 10 }),
  tipoConjunto: text("tipo_conjunto").notNull(), // "bitrem" | "tritrem"
  empresa: text("empresa").notNull(),
  transportadora: text("transportadora").notNull().default(""),
  ativo: boolean("ativo").notNull().default(true),
});

export const insertConjuntoSchema = createInsertSchema(conjuntos).omit({ id: true });
export type InsertConjunto = z.infer<typeof insertConjuntoSchema>;
export type Conjunto = typeof conjuntos.$inferSelect;

// Preventiva — pré-cadastro de pontos por tipo (20/40/60/80) e tipoConjunto (bitrem/tritrem)
export const preventivaChecklist = pgTable("preventiva_checklist", {
  id: serial("id").primaryKey(),
  tipo: text("tipo").notNull(),            // "20" | "40" | "60" | "80"
  tipoConjunto: text("tipo_conjunto").notNull(), // "bitrem" | "tritrem"
  mapa: text("mapa").notNull(),            // "eletrica" | "estrutural" | "catracas" | "quintaRoda" | "pneumatica" | "borracharia" | "mecanica" | "adicional"
  pontoId: text("ponto_id").notNull(),     // e.g. "est-sr1-mesa5roda" (ou uuid para adicionais)
  label: text("label").notNull(),          // human-readable label
  ativo: boolean("ativo").notNull().default(true), // se o ponto está ativo para esta preventiva
  acao: text("acao"),                      // "checar" | "trocar" | "ajustar" | "lubrificar" | "limpar" | outro livre
  observacao: text("observacao"),          // observação do admin sobre este item
  tempo: integer("tempo"),                 // tempo estimado em minutos para executar o item
});

export const insertPreventivaChecklistSchema = createInsertSchema(preventivaChecklist).omit({ id: true });
export type InsertPreventivaChecklist = z.infer<typeof insertPreventivaChecklistSchema>;
export type PreventivaChecklist = typeof preventivaChecklist.$inferSelect;
