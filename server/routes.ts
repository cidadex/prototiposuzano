import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { insertFuncionarioSchema, insertUserSchema, users as usersTable, insertPreventivaChecklistSchema, insertAgendamentoPreventivaSchema, insertPreventivaItemSchema, insertConjuntoSchema, agendamentosPreventiva, insertWhatsappDestinatarioSchema } from "@shared/schema";
import { notifyEntrada, notifySaida, sendTestMessage, isWhatsappConfigured } from "./whatsapp";
import type { InsertPreventivaItem } from "@shared/schema";
import { z } from "zod";
import { randomUUID } from "crypto";
import { desc, or, eq, and, isNull } from "drizzle-orm";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const sessionTokens = new Map<string, string>();

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Register object storage routes for image uploads
  registerObjectStorageRoutes(app);

  // === AUTH ENDPOINTS ===

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Usuário e senha são obrigatórios" });
      }
      const user = await storage.getUserByUsername(username);
      if (!user || user.password !== password) {
        return res.status(401).json({ error: "Usuário ou senha inválidos" });
      }
      const token = randomUUID();
      sessionTokens.set(token, user.id);
      res.json({ token, user: { id: user.id, username: user.username } });
    } catch (error) {
      console.error("Erro no login:", error);
      res.status(500).json({ error: "Erro no login" });
    }
  });

  app.post("/api/auth/register", async (req, res) => {
    try {
      const parsed = insertUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const existing = await storage.getUserByUsername(parsed.data.username);
      if (existing) {
        return res.status(400).json({ error: "Usuário já existe" });
      }
      const user = await storage.createUser(parsed.data);
      const token = randomUUID();
      sessionTokens.set(token, user.id);
      res.status(201).json({ token, user: { id: user.id, username: user.username } });
    } catch (error) {
      console.error("Erro no registro:", error);
      res.status(500).json({ error: "Erro no registro" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Token não fornecido" });
      }
      const token = authHeader.substring(7);
      const userId = sessionTokens.get(token);
      if (!userId) {
        return res.status(401).json({ error: "Token inválido" });
      }
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(401).json({ error: "Usuário não encontrado" });
      }
      res.json({ user: { id: user.id, username: user.username } });
    } catch (error) {
      console.error("Erro ao verificar sessão:", error);
      res.status(500).json({ error: "Erro ao verificar sessão" });
    }
  });

  app.get("/api/auth/check-users", async (_req, res) => {
    try {
      const allUsers = await db.select().from(usersTable).limit(1);
      res.json({ hasUsers: allUsers.length > 0 });
    } catch (error) {
      res.json({ hasUsers: false });
    }
  });

  // Health check route
  app.get("/health", (_req, res) => {
    res.status(200).send("OK");
  });

  // Seed: carrega seed.sql no banco atual (idempotente — ON CONFLICT DO NOTHING)
  app.get("/seed", async (_req, res) => {
    try {
      const candidates = [
        join(process.cwd(), "seed.sql"),
        join(process.cwd(), "..", "seed.sql"),
        "/home/runner/workspace/seed.sql",
      ];
      const seedPath = candidates.find((p) => existsSync(p));
      if (!seedPath) {
        return res.status(404).type("html").send(
          `<h1>seed.sql não encontrado</h1><p>Procurado em:</p><pre>${candidates.join("\n")}</pre>`
        );
      }
      const sql = readFileSync(seedPath, "utf-8");
      const pg = (await import("pg")).default;
      const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
      await client.connect();
      try {
        await client.query(sql);
      } finally {
        await client.end();
      }
      const counts = await db.execute(
        // contagens pra confirmar
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (await import("drizzle-orm")).sql`
          SELECT
            (SELECT count(*) FROM ordens_servico)::int AS os,
            (SELECT count(*) FROM os_itens)::int AS itens,
            (SELECT count(*) FROM conjuntos)::int AS conjuntos,
            (SELECT count(*) FROM empresas)::int AS empresas,
            (SELECT count(*) FROM funcionarios)::int AS funcionarios,
            (SELECT count(*) FROM transportadoras)::int AS transportadoras
        `
      );
      const row: any = (counts as any).rows?.[0] ?? (counts as any)[0] ?? counts;
      res.type("html").send(
        `<h1>Seed executada com sucesso</h1>
         <p>Arquivo: <code>${seedPath}</code></p>
         <ul>
           <li>OS: ${row.os}</li>
           <li>Itens: ${row.itens}</li>
           <li>Conjuntos: ${row.conjuntos}</li>
           <li>Empresas: ${row.empresas}</li>
           <li>Funcionários: ${row.funcionarios}</li>
           <li>Transportadoras: ${row.transportadoras}</li>
         </ul>
         <p>Pode rodar de novo, é idempotente (ON CONFLICT DO NOTHING).</p>`
      );
    } catch (e: any) {
      console.error("[seed] erro:", e);
      res.status(500).type("html").send(
        `<h1>Erro ao executar seed</h1><pre>${(e?.message || String(e)).replace(/</g, "&lt;")}</pre>`
      );
    }
  });

  app.get("/api/funcionarios", async (req, res) => {
    try {
      const funcionarios = await storage.getAllFuncionarios();
      res.json(funcionarios);
    } catch (error) {
      console.error("Erro ao buscar funcionários:", error);
      res.status(500).json({ error: "Erro ao buscar funcionários" });
    }
  });

  app.get("/api/funcionarios/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const funcionario = await storage.getFuncionarioById(id);
      if (!funcionario) {
        return res.status(404).json({ error: "Funcionário não encontrado" });
      }
      res.json(funcionario);
    } catch (error) {
      console.error("Erro ao buscar funcionário:", error);
      res.status(500).json({ error: "Erro ao buscar funcionário" });
    }
  });

  app.post("/api/auth/pin", async (req, res) => {
    try {
      const { pin } = req.body;
      if (!pin || typeof pin !== "string") {
        return res.status(400).json({ error: "PIN inválido" });
      }
      const funcionario = await storage.getFuncionarioByPin(pin);
      if (!funcionario) {
        return res.status(401).json({ error: "PIN não encontrado" });
      }
      if (!funcionario.ativo) {
        return res.status(401).json({ error: "Funcionário inativo" });
      }
      res.json(funcionario);
    } catch (error) {
      console.error("Erro na autenticação:", error);
      res.status(500).json({ error: "Erro na autenticação" });
    }
  });

  app.post("/api/funcionarios", async (req, res) => {
    try {
      const parsed = insertFuncionarioSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const existingByPin = await storage.getFuncionarioByPin(parsed.data.pin);
      if (existingByPin) {
        return res.status(400).json({ error: "PIN já está em uso" });
      }
      const funcionario = await storage.createFuncionario(parsed.data);
      res.status(201).json(funcionario);
    } catch (error) {
      console.error("Erro ao criar funcionário:", error);
      res.status(500).json({ error: "Erro ao criar funcionário" });
    }
  });

  const updateFuncionarioSchema = z.object({
    nome: z.string().min(1).optional(),
    pin: z.string().length(4).optional(),
    cargo: z.string().min(1).optional(),
    permNovaOs: z.boolean().optional(),
    permDiagnostico: z.boolean().optional(),
    permManutencao: z.boolean().optional(),
    permQualidade: z.boolean().optional(),
    permAguardandoPeca: z.boolean().optional(),
    permAguardandoAprovacao: z.boolean().optional(),
    permAcompanharOs: z.boolean().optional(),
    permLaudoTecnico: z.boolean().optional(),
    ativo: z.boolean().optional(),
  }).strict();

  app.patch("/api/funcionarios/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getFuncionarioById(id);
      if (!existing) {
        return res.status(404).json({ error: "Funcionário não encontrado" });
      }
      
      const { id: _, ...bodyWithoutId } = req.body;
      const parsed = updateFuncionarioSchema.safeParse(bodyWithoutId);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      
      if (parsed.data.pin && parsed.data.pin !== existing.pin) {
        const existingByPin = await storage.getFuncionarioByPin(parsed.data.pin);
        if (existingByPin) {
          return res.status(400).json({ error: "PIN já está em uso" });
        }
      }
      
      const funcionario = await storage.updateFuncionario(id, parsed.data);
      res.json(funcionario);
    } catch (error) {
      console.error("Erro ao atualizar funcionário:", error);
      res.status(500).json({ error: "Erro ao atualizar funcionário" });
    }
  });

  app.delete("/api/funcionarios/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteFuncionario(id);
      if (!deleted) {
        return res.status(404).json({ error: "Funcionário não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Erro ao excluir funcionário:", error);
      res.status(500).json({ error: "Erro ao excluir funcionário" });
    }
  });

  // === ORDENS DE SERVIÇO ===

  app.get("/api/os", async (req, res) => {
    try {
      const { status, empresa, numero } = req.query;
      let osList;
      if (numero && typeof numero === "string") {
        const n = parseInt(numero);
        if (!isNaN(n)) {
          const found = await storage.getOSByNumero(n);
          osList = found ? [found] : [];
        } else {
          osList = [];
        }
      } else if (status && typeof status === "string") {
        osList = await storage.getOSByStatus(status);
      } else if (empresa && typeof empresa === "string") {
        osList = await storage.getOSByEmpresa(empresa);
      } else {
        osList = await storage.getAllOS();
      }
      const osWithItens = await Promise.all(
        osList.map(async (os) => ({
          ...os,
          itens: await storage.getOSItens(os.id),
        }))
      );
      res.json(osWithItens);
    } catch (error) {
      console.error("Erro ao buscar OS:", error);
      res.status(500).json({ error: "Erro ao buscar ordens de serviço" });
    }
  });

  app.get("/api/os/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const os = await storage.getOSById(id);
      if (!os) {
        return res.status(404).json({ error: "OS não encontrada" });
      }
      const itens = await storage.getOSItens(os.id);
      res.json({ ...os, itens });
    } catch (error) {
      console.error("Erro ao buscar OS:", error);
      res.status(500).json({ error: "Erro ao buscar ordem de serviço" });
    }
  });

  app.post("/api/os/motorista", async (req, res) => {
    try {
      const { placa } = req.body;
      if (!placa) {
        return res.status(400).json({ error: "Placa é obrigatória" });
      }
      const os = await storage.getOSByPlaca(placa);
      if (!os) {
        return res.status(404).json({ error: "Nenhuma OS encontrada para esta placa" });
      }
      const itens = await storage.getOSItens(os.id);
      res.json({ ...os, itens });
    } catch (error) {
      console.error("Erro ao buscar OS por placa:", error);
      res.status(500).json({ error: "Erro ao buscar OS" });
    }
  });

  const createOSSchema = z.object({
    placa: z.string().min(1),
    conjunto: z.string().min(1),
    empresa: z.string().min(1),
    transportadora: z.string().min(1),
    responsavel: z.string().min(1),
    codigoAcesso: z.string().min(1),
    itens: z.array(z.object({
      categoria: z.string().min(1),
      descricao: z.string().min(1),
      fotoUrl: z.string().optional(),
    })),
    dataCriacao: z.string().optional(),
    tipoConjunto: z.string().optional(),
    placa2: z.string().optional(),
    placa3: z.string().optional(),
    rodas: z.string().optional(),
  });

  app.post("/api/os", async (req, res) => {
    try {
      const parsed = createOSSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      
      const numero = await storage.getNextOSNumero();
      const { itens, dataCriacao, tipoConjunto, placa2, placa3, rodas, ...osData } = parsed.data;
      
      const os = await storage.createOS({
        ...osData,
        numero,
        placa: osData.placa.toUpperCase(),
        status: "diagnostico",
        ...(dataCriacao && { dataCriacao: new Date(dataCriacao) }),
        ...(tipoConjunto && { tipoConjunto }),
        ...(placa2 && { placa2: placa2.toUpperCase() }),
        ...(placa3 && { placa3: placa3.toUpperCase() }),
        ...(rodas && { rodas }),
      });

      // Auto-registro de conjunto se tipoConjunto e placa2 estiverem presentes
      let conjuntoWarning: string | undefined;
      if (tipoConjunto && placa2) {
        const p1 = osData.placa.toUpperCase();
        const p2 = placa2.toUpperCase();
        const p3 = placa3 ? placa3.toUpperCase() : null;
        try {
          const existing = await storage.getConjuntoByPlacas(p1, p2, p3);
          if (!existing) {
            await storage.createConjunto({
              placa1: p1,
              placa2: p2,
              ...(p3 ? { placa3: p3 } : {}),
              tipoConjunto,
              empresa: osData.empresa,
              transportadora: osData.transportadora || "",
              ativo: true,
            });
          }
        } catch (conjErr) {
          conjuntoWarning = "Conjunto não pôde ser registrado automaticamente";
          console.error(`[OS ${os.numero}] Falha ao auto-registrar conjunto (${osData.placa}+${placa2}${placa3 ? '+' + placa3 : ''}):`, conjErr);
        }
      }
      
      const createdItens = await storage.createOSItens(
        itens.map(item => ({ ...item, osId: os.id }))
      );
      
      res.status(201).json({ ...os, itens: createdItens, ...(conjuntoWarning ? { conjuntoWarning } : {}) });
    } catch (error) {
      console.error("Erro ao criar OS:", error);
      res.status(500).json({ error: "Erro ao criar ordem de serviço" });
    }
  });

  const updateOSSchema = z.object({
    status: z.string().optional(),
    responsavelDiagnosticoId: z.number().optional(),
    responsavelDiagnosticoNome: z.string().optional(),
    responsavelDiagnosticoIp: z.string().optional(),
    responsavelManutencaoId: z.number().optional(),
    responsavelManutencaoNome: z.string().optional(),
    responsavelManutencaoIp: z.string().optional(),
    responsavelQualidadeId: z.number().optional(),
    responsavelQualidadeNome: z.string().optional(),
    responsavelQualidadeIp: z.string().optional(),
    observacaoGeralQualidade: z.string().optional(),
    laudoTecnico: z.string().optional(),
    causaManutencao: z.string().optional(),
    inicioDiagnostico: z.any().nullable().optional(),
    fimDiagnostico: z.any().nullable().optional(),
    inicioManutencao: z.any().nullable().optional(),
    fimManutencao: z.any().nullable().optional(),
    dataFinalizacao: z.any().nullable().optional(),
    tempoRetrabalho: z.number().nullable().optional(),
    rodas: z.string().nullable().optional(),
  });

  app.patch("/api/os/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getOSById(id);
      if (!existing) {
        return res.status(404).json({ error: "OS não encontrada" });
      }
      
      const { id: _, ...bodyWithoutId } = req.body;
      
      // Log para debug do tempoRetrabalho
      if (bodyWithoutId.tempoRetrabalho !== undefined) {
        console.log(`[PATCH OS ${id}] tempoRetrabalho recebido:`, bodyWithoutId.tempoRetrabalho);
      }
      
      const parsed = updateOSSchema.safeParse(bodyWithoutId);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      
      // Capturar IP se houver mudança de responsável
      const data: Record<string, any> = { ...parsed.data };
      const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const ipStr = Array.isArray(clientIp) ? clientIp[0] : clientIp || "";

      if (data.responsavelDiagnosticoNome && !data.responsavelDiagnosticoIp) data.responsavelDiagnosticoIp = ipStr;
      if (data.responsavelManutencaoNome && !data.responsavelManutencaoIp) data.responsavelManutencaoIp = ipStr;
      if (data.responsavelQualidadeNome && !data.responsavelQualidadeIp) data.responsavelQualidadeIp = ipStr;

      // Converter strings de data para objetos Date (tratando null explicitamente)
      if (data.inicioDiagnostico !== undefined) {
        if (data.inicioDiagnostico === null) {
          data.inicioDiagnostico = null;
        } else if (typeof data.inicioDiagnostico === 'string') {
          data.inicioDiagnostico = new Date(data.inicioDiagnostico);
        }
      }
      if (data.fimDiagnostico !== undefined) {
        if (data.fimDiagnostico === null) {
          data.fimDiagnostico = null;
        } else if (typeof data.fimDiagnostico === 'string') {
          data.fimDiagnostico = new Date(data.fimDiagnostico);
        }
      }
      if (data.inicioManutencao !== undefined) {
        if (data.inicioManutencao === null) {
          data.inicioManutencao = null;
        } else if (typeof data.inicioManutencao === 'string') {
          data.inicioManutencao = new Date(data.inicioManutencao);
        }
      }
      if (data.fimManutencao !== undefined) {
        if (data.fimManutencao === null) {
          data.fimManutencao = null;
        } else if (typeof data.fimManutencao === 'string') {
          data.fimManutencao = new Date(data.fimManutencao);
        }
      }
      if (data.dataFinalizacao !== undefined) {
        if (data.dataFinalizacao === null) {
          data.dataFinalizacao = null;
        } else if (typeof data.dataFinalizacao === 'string') {
          data.dataFinalizacao = new Date(data.dataFinalizacao);
        } else if (data.dataFinalizacao instanceof Date) {
          // já é Date, mantém
        }
      }
      
      // Remover campos undefined para evitar erros no Drizzle
      const cleanData: Record<string, any> = {};
      for (const [key, value] of Object.entries(data)) {
        if (value !== undefined) {
          cleanData[key] = value;
        }
      }

      const os = await storage.updateOS(id, cleanData);
      const itens = await storage.getOSItens(id);

      // === GATILHOS DE NOTIFICAÇÃO WHATSAPP ===
      try {
        const prevStatus = existing.status;
        const newStatus = os?.status;
        // Disparo de Entrada: validação do diagnóstico (saiu de "diagnostico" para "manutencao" ou "qualidade")
        if (
          os &&
          newStatus &&
          newStatus !== prevStatus &&
          prevStatus === "diagnostico" &&
          (newStatus === "manutencao" || newStatus === "qualidade")
        ) {
          notifyEntrada(os, itens).catch((e) => console.error("notifyEntrada falhou:", e));
        }
        // Disparo de Saída: encerramento da O.S.
        if (
          os &&
          newStatus &&
          newStatus !== prevStatus &&
          newStatus === "finalizado"
        ) {
          notifySaida(os).catch((e) => console.error("notifySaida falhou:", e));
        }
      } catch (e) {
        console.error("Erro ao disparar WhatsApp:", e);
      }

      res.json({ ...os, itens });
    } catch (error) {
      console.error("Erro ao atualizar OS:", error);
      res.status(500).json({ error: "Erro ao atualizar ordem de serviço" });
    }
  });

  // === ROTAS WHATSAPP ===

  app.get("/api/whatsapp/status", async (_req, res) => {
    res.json({
      configured: isWhatsappConfigured(),
      from: process.env.TWILIO_WHATSAPP_FROM || null,
    });
  });

  app.get("/api/whatsapp/destinatarios", async (_req, res) => {
    try {
      const list = await storage.getAllWhatsappDestinatarios();
      res.json(list);
    } catch (error) {
      console.error("Erro ao listar destinatários:", error);
      res.status(500).json({ error: "Erro ao listar destinatários" });
    }
  });

  app.post("/api/whatsapp/destinatarios", async (req, res) => {
    try {
      const parsed = insertWhatsappDestinatarioSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const created = await storage.createWhatsappDestinatario(parsed.data);
      res.status(201).json(created);
    } catch (error) {
      console.error("Erro ao criar destinatário:", error);
      res.status(500).json({ error: "Erro ao criar destinatário" });
    }
  });

  app.patch("/api/whatsapp/destinatarios/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateWhatsappDestinatario(id, req.body);
      if (!updated) return res.status(404).json({ error: "Destinatário não encontrado" });
      res.json(updated);
    } catch (error) {
      console.error("Erro ao atualizar destinatário:", error);
      res.status(500).json({ error: "Erro ao atualizar destinatário" });
    }
  });

  app.delete("/api/whatsapp/destinatarios/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const ok = await storage.deleteWhatsappDestinatario(id);
      if (!ok) return res.status(404).json({ error: "Destinatário não encontrado" });
      res.json({ success: true });
    } catch (error) {
      console.error("Erro ao deletar destinatário:", error);
      res.status(500).json({ error: "Erro ao deletar destinatário" });
    }
  });

  app.post("/api/whatsapp/test", async (req, res) => {
    try {
      const { telefone } = req.body || {};
      if (!telefone) return res.status(400).json({ error: "Telefone obrigatório" });
      if (!isWhatsappConfigured()) {
        return res.status(503).json({ error: "Twilio não configurado. Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN e TWILIO_WHATSAPP_FROM." });
      }
      const r = await sendTestMessage(telefone);
      if (!r.ok) return res.status(500).json({ error: r.error || "Falha no envio" });
      res.json({ success: true, sid: r.sid });
    } catch (error: any) {
      console.error("Erro ao enviar teste:", error);
      res.status(500).json({ error: error?.message || "Erro ao enviar teste" });
    }
  });

  app.get("/api/whatsapp/logs", async (_req, res) => {
    try {
      const logs = await storage.getRecentWhatsappLogs(100);
      res.json(logs);
    } catch (error) {
      console.error("Erro ao listar logs:", error);
      res.status(500).json({ error: "Erro ao listar logs" });
    }
  });

  app.delete("/api/os/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteOS(id);
      if (!deleted) {
        return res.status(404).json({ error: "OS não encontrada" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Erro ao excluir OS:", error);
      res.status(500).json({ error: "Erro ao excluir ordem de serviço" });
    }
  });

  // === ITENS DA OS ===

  app.post("/api/os/:osId/itens", async (req, res) => {
    try {
      const osId = parseInt(req.params.osId);
      const os = await storage.getOSById(osId);
      if (!os) {
        return res.status(404).json({ error: "OS não encontrada" });
      }
      
      const { categoria, descricao, item, descricaoCustom, acao, tempoEstimado, inicioTimer, executado, executadoPorNome, fotoDiagnostico, fotoUrl, fotoManutencao, fotoQualidade } = req.body;
      if (!categoria || !descricao) {
        return res.status(400).json({ error: "Categoria e descrição são obrigatórios" });
      }

      // Proteção contra duplicatas: verifica se já existe item com mesma categoria+descrição
      const existingItens = await storage.getOSItens(osId);
      const duplicate = existingItens.find(
        i => i.categoria === categoria && i.descricao === descricao
      );
      if (duplicate) {
        return res.status(409).json({ error: "Item duplicado: já existe um item com a mesma categoria e descrição nesta OS", item: duplicate });
      }
      
      const newItem = await storage.createOSItem({ 
        osId, 
        categoria, 
        descricao,
        item: item || null,
        descricaoCustom: descricaoCustom || null,
        acao: acao || null,
        tempoEstimado: tempoEstimado || null,
        inicioTimer: inicioTimer || null,
        ...(executado !== undefined && { executado }),
        ...(executadoPorNome && { executadoPorNome }),
        ...(fotoDiagnostico && { fotoDiagnostico }),
        ...(fotoUrl && { fotoUrl }),
        ...(fotoManutencao && { fotoManutencao }),
        ...(fotoQualidade && { fotoQualidade }),
      });
      res.status(201).json(newItem);
    } catch (error) {
      console.error("Erro ao criar item:", error);
      res.status(500).json({ error: "Erro ao criar item" });
    }
  });

  const updateOSItemSchema = z.object({
    categoria: z.string().optional(),
    descricao: z.string().optional(),
    item: z.string().nullable().optional(),
    descricaoCustom: z.string().nullable().optional(),
    tempoEstimado: z.number().nullable().optional(),
    acao: z.string().nullable().optional(),
    observacao: z.string().nullable().optional(),
    inicioTimer: z.number().nullable().optional(),
    timerPausado: z.boolean().optional(),
    totalPausa: z.number().nullable().optional(),
    tempoExecutadoAntesAguardarPeca: z.number().nullable().optional(),
    tempoTotalAguardandoPeca: z.number().nullable().optional(),
    tempoExecutadoAntesAguardarAprovacao: z.number().nullable().optional(),
    tempoTotalAguardandoAprovacao: z.number().nullable().optional(),
    pecaSolicitada: z.string().nullable().optional(),
    aguardandoPeca: z.boolean().optional(),
    inicioAguardandoPeca: z.number().nullable().optional(),
    aguardandoAprovacao: z.boolean().optional(),
    inicioAguardandoAprovacao: z.number().nullable().optional(),
    motivoAprovacao: z.string().nullable().optional(),
    observacaoQualidade: z.string().nullable().optional(),
    fotoUrl: z.string().nullable().optional(),
    fotoDiagnostico: z.string().nullable().optional(),
    fotoManutencao: z.string().nullable().optional(),
    fotoQualidade: z.string().nullable().optional(),
    executado: z.boolean().optional(),
    executadoPorId: z.number().nullable().optional(),
    executadoPorNome: z.string().nullable().optional(),
    executadoPorIp: z.string().nullable().optional(),
  });

  app.patch("/api/os/:osId/itens/:itemId", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const existing = await storage.getOSItemById(itemId);
      if (!existing) {
        return res.status(404).json({ error: "Item não encontrado" });
      }
      
      const { id: _, osId: __, ...bodyWithoutIds } = req.body;
      const parsed = updateOSItemSchema.safeParse(bodyWithoutIds);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      
      // Capturar IP se houver mudança de executor
      const data = { ...parsed.data };
      if (data.executadoPorNome && !data.executadoPorIp) {
        const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        data.executadoPorIp = Array.isArray(clientIp) ? clientIp[0] : clientIp || "";
      }

      const item = await storage.updateOSItem(itemId, data);
      res.json(item);
    } catch (error) {
      console.error("Erro ao atualizar item:", error);
      res.status(500).json({ error: "Erro ao atualizar item" });
    }
  });

  app.delete("/api/os/:osId/itens/:itemId", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const deleted = await storage.deleteOSItem(itemId);
      if (!deleted) {
        return res.status(404).json({ error: "Item não encontrado" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Erro ao excluir item:", error);
      res.status(500).json({ error: "Erro ao excluir item" });
    }
  });

  // === HISTÓRICO DE ITENS ===

  app.get("/api/os/:osId/historico", async (req, res) => {
    try {
      const osId = parseInt(req.params.osId);
      const historico = await storage.getOSHistorico(osId);
      res.json(historico);
    } catch (error) {
      console.error("Erro ao buscar histórico:", error);
      res.status(500).json({ error: "Erro ao buscar histórico" });
    }
  });

  app.get("/api/os/:osId/itens/:itemId/historico", async (req, res) => {
    try {
      const itemId = parseInt(req.params.itemId);
      const historico = await storage.getOSItemHistorico(itemId);
      res.json(historico);
    } catch (error) {
      console.error("Erro ao buscar histórico do item:", error);
      res.status(500).json({ error: "Erro ao buscar histórico do item" });
    }
  });

  const createOSItemHistoricoSchema = z.object({
    osItemId: z.number(),
    osId: z.number(),
    tipo: z.string(),
    executadoPorId: z.number().nullable().optional(),
    executadoPorNome: z.string().nullable().optional(),
    executadoPorIp: z.string().nullable().optional(),
    tempoGasto: z.number().nullable().optional(),
    inicioTimer: z.number().nullable().optional(),
    fimTimer: z.number().nullable().optional(),
    resultado: z.string().nullable().optional(),
    observacao: z.string().nullable().optional(),
  });

  app.post("/api/os/:osId/itens/:itemId/historico", async (req, res) => {
    try {
      const parsed = createOSItemHistoricoSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      
      // Capturar IP automaticamente
      const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const ipStr = Array.isArray(clientIp) ? clientIp[0] : clientIp || "";
      
      const data = {
        ...parsed.data,
        executadoPorIp: parsed.data.executadoPorIp || ipStr,
      };
      
      const historico = await storage.createOSItemHistorico(data);
      res.status(201).json(historico);
    } catch (error) {
      console.error("Erro ao criar histórico:", error);
      res.status(500).json({ error: "Erro ao criar histórico" });
    }
  });

  // === EMPRESAS E TRANSPORTADORAS ===

  app.get("/api/empresas", async (req, res) => {
    try {
      const lista = await storage.getAllEmpresas();
      res.json(lista);
    } catch (error) {
      console.error("Erro ao buscar empresas:", error);
      res.status(500).json({ error: "Erro ao buscar empresas" });
    }
  });

  app.get("/api/transportadoras", async (req, res) => {
    try {
      const lista = await storage.getAllTransportadoras();
      res.json(lista);
    } catch (error) {
      console.error("Erro ao buscar transportadoras:", error);
      res.status(500).json({ error: "Erro ao buscar transportadoras" });
    }
  });

  app.get("/api/veiculos", async (req, res) => {
    try {
      const lista = await storage.getAllVeiculos();
      res.json(lista);
    } catch (error) {
      console.error("Erro ao buscar veículos:", error);
      res.status(500).json({ error: "Erro ao buscar veículos" });
    }
  });

  app.get("/api/veiculos/todos", async (_req, res) => {
    try {
      const lista = await storage.getAllVeiculosTodos();
      res.json(lista);
    } catch (error) {
      console.error("Erro ao buscar todos os veículos:", error);
      res.status(500).json({ error: "Erro ao buscar veículos" });
    }
  });

  // === VERIFICAR ACESSO ADMIN (TEMPORÁRIO) ===
  app.post("/api/admin/verificar-acesso", async (req, res) => {
    try {
      const { pin } = req.body;
      const funcionario = await storage.getFuncionarioByPin(pin);
      if (!funcionario || funcionario.id !== 39) {
        return res.status(403).json({ error: "Acesso negado. Apenas o administrador (Daniel) pode gerenciar as OS." });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao verificar acesso" });
    }
  });

  // === DELETAR OS SELECIONADAS (TEMPORÁRIO) ===
  app.post("/api/admin/deletar-os", async (req, res) => {
    try {
      const { pin, osIds } = req.body;
      
      const funcionario = await storage.getFuncionarioByPin(pin);
      if (!funcionario || funcionario.id !== 39) {
        return res.status(403).json({ error: "Acesso negado." });
      }

      if (!Array.isArray(osIds) || osIds.length === 0) {
        return res.status(400).json({ error: "Nenhuma OS selecionada." });
      }
      
      for (const id of osIds) {
        await storage.deleteOS(id);
      }
      
      res.json({ success: true, message: `${osIds.length} OS removida(s) com sucesso.` });
    } catch (error) {
      console.error("Erro ao deletar OS:", error);
      res.status(500).json({ error: "Erro ao deletar OS" });
    }
  });

  // === MIGRAÇÃO: popular banco com dados do desenvolvimento ===
  app.get("/api/admin/migrar-dados", async (req, res) => {
    const token = req.query.token as string;
    if (token !== "ATRUCK_MIGR_2026") {
      return res.status(403).json({ error: "Token inválido." });
    }

    const sqlPath = join(process.cwd(), "server", "migration-data.sql");
    if (!existsSync(sqlPath)) {
      return res.status(404).json({ error: "Arquivo de migração não encontrado." });
    }

    try {
      const sqlRaw = readFileSync(sqlPath, "utf-8");

      // Separar statements individuais (dividir por ';' no final da linha)
      const statements = sqlRaw
        .split(/;\s*\n/)
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith("--") && !s.startsWith("\\"));

      const results: { stmt: string; ok: boolean; err?: string }[] = [];
      let successCount = 0;
      let errorCount = 0;

      for (const stmt of statements) {
        try {
          await db.execute(stmt as any);
          successCount++;
          results.push({ stmt: stmt.slice(0, 80) + "...", ok: true });
        } catch (err: any) {
          errorCount++;
          results.push({ stmt: stmt.slice(0, 80) + "...", ok: false, err: err.message });
          // Continua mesmo com erro para não parar no meio
        }
      }

      // Contagem final
      const counts = await db.execute(`
        SELECT 
          (SELECT COUNT(*) FROM funcionarios)::int as funcionarios,
          (SELECT COUNT(*) FROM ordens_servico)::int as ordens_servico,
          (SELECT COUNT(*) FROM os_itens)::int as os_itens,
          (SELECT COUNT(*) FROM os_item_historico)::int as os_item_historico
      ` as any);

      return res.json({
        success: true,
        mensagem: `Migração concluída: ${successCount} statements OK, ${errorCount} com erro.`,
        totais: counts.rows?.[0] ?? counts,
        erros: results.filter(r => !r.ok).slice(0, 10),
      });
    } catch (err: any) {
      console.error("Erro na migração:", err);
      return res.status(500).json({ error: err.message });
    }
  });

  // === VEICULOS PRE-CADASTRO ENDPOINTS ===

  app.post("/api/veiculos", async (req, res) => {
    try {
      const { placa, tipo, empresa, transportadora } = req.body;
      if (!placa || !tipo || !empresa) {
        return res.status(400).json({ error: "placa, tipo e empresa são obrigatórios" });
      }
      const existing = await storage.getVeiculoByPlaca(placa.toUpperCase());
      if (existing) {
        return res.status(400).json({ error: "Placa já cadastrada" });
      }
      const veiculo = await storage.createVeiculo({
        placa: placa.toUpperCase(),
        tipo,
        empresa,
        transportadora: transportadora || "",
        status: "Em Operação",
        ativo: true,
      });
      res.status(201).json(veiculo);
    } catch (error) {
      console.error("Erro ao criar veículo:", error);
      res.status(500).json({ error: "Erro ao criar veículo" });
    }
  });

  app.post("/api/veiculos/batch", async (req, res) => {
    try {
      const { placas, empresa, transportadora } = req.body;
      if (!Array.isArray(placas) || placas.length === 0 || !empresa) {
        return res.status(400).json({ error: "placas e empresa são obrigatórios" });
      }
      const results: { placa: string; ok: boolean; error?: string }[] = [];
      for (const p of placas) {
        const upper = (p as string).toUpperCase().trim();
        if (!upper) continue;
        try {
          const existing = await storage.getVeiculoByPlaca(upper);
          if (existing) {
            results.push({ placa: upper, ok: false, error: "Placa já cadastrada" });
            continue;
          }
          await storage.createVeiculo({
            placa: upper,
            tipo: "Conjunto",
            empresa,
            transportadora: transportadora || "",
            status: "Em Operação",
            ativo: true,
          });
          results.push({ placa: upper, ok: true });
        } catch (e) {
          results.push({ placa: upper, ok: false, error: "Erro interno" });
        }
      }
      res.status(201).json({ results });
    } catch (error) {
      console.error("Erro ao criar veículos em lote:", error);
      res.status(500).json({ error: "Erro ao criar veículos em lote" });
    }
  });

  app.patch("/api/veiculos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateVeiculo(id, req.body);
      if (!updated) return res.status(404).json({ error: "Veículo não encontrado" });
      res.json(updated);
    } catch (error) {
      console.error("Erro ao atualizar veículo:", error);
      res.status(500).json({ error: "Erro ao atualizar veículo" });
    }
  });

  // === AGENDAMENTOS PREVENTIVA ENDPOINTS ===

  app.get("/api/agendamentos-preventiva", async (_req, res) => {
    try {
      const agendamentos = await storage.getAllAgendamentosPreventiva();
      res.json(agendamentos);
    } catch (error) {
      console.error("Erro ao buscar agendamentos:", error);
      res.status(500).json({ error: "Erro ao buscar agendamentos" });
    }
  });

  app.get("/api/agendamentos-preventiva/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const ag = await storage.getAgendamentoPreventivaById(id);
      if (!ag) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json(ag);
    } catch (error) {
      console.error("Erro ao buscar agendamento:", error);
      res.status(500).json({ error: "Erro ao buscar agendamento" });
    }
  });

  app.post("/api/agendamentos-preventiva", async (req, res) => {
    try {
      const parsed = insertAgendamentoPreventivaSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const agendamento = await storage.createAgendamentoPreventiva(parsed.data);
      res.status(201).json(agendamento);
    } catch (error) {
      console.error("Erro ao criar agendamento:", error);
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  app.patch("/api/agendamentos-preventiva/:id/status", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status, inicioExecucao, fimExecucao, qualidadePorNome } = req.body;
      if (!status) return res.status(400).json({ error: "status é obrigatório" });
      const updated = await storage.updateAgendamentoPreventivaStatus(id, status, inicioExecucao, fimExecucao, qualidadePorNome);
      if (!updated) return res.status(404).json({ error: "Agendamento não encontrado" });

      // If concluding, update ultima_manutencao on the vehicle
      if (status === "Concluída") {
        const veiculo = await storage.getVeiculoByPlaca(updated.placa);
        if (veiculo) {
          await storage.updateVeiculo(veiculo.id, { ultimaManutencao: new Date() });
        }
      }

      res.json(updated);
    } catch (error) {
      console.error("Erro ao atualizar status:", error);
      res.status(500).json({ error: "Erro ao atualizar status" });
    }
  });

  // === PREVENTIVA ITENS ENDPOINTS ===

  app.get("/api/agendamentos-preventiva/:id/itens", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const itens = await storage.getPreventivaItens(id);
      res.json(itens);
    } catch (error) {
      console.error("Erro ao buscar itens:", error);
      res.status(500).json({ error: "Erro ao buscar itens" });
    }
  });

  app.post("/api/agendamentos-preventiva/:id/itens", async (req, res) => {
    try {
      const agendamentoId = parseInt(req.params.id);
      const { items } = req.body;
      if (!Array.isArray(items)) return res.status(400).json({ error: "items deve ser um array" });

      // Validate and parse each item
      const parsedItems: InsertPreventivaItem[] = [];
      for (let i = 0; i < items.length; i++) {
        const raw = items[i];
        const result = insertPreventivaItemSchema.safeParse({ ...raw, agendamentoId });
        if (!result.success) {
          return res.status(400).json({ error: `Item ${i} inválido: ${result.error.message}` });
        }
        parsedItems.push(result.data);
      }
      // Additive insert: only create items whose pontoId doesn't already exist
      const existing = await storage.getPreventivaItens(agendamentoId);
      const existingPontoIds = new Set(existing.map(e => e.pontoId));
      const newItems = parsedItems.filter(p => !existingPontoIds.has(p.pontoId));
      const created = await storage.createPreventivaItens(newItems);
      res.status(201).json(created);
    } catch (error) {
      console.error("Erro ao criar itens:", error);
      res.status(500).json({ error: "Erro ao criar itens" });
    }
  });

  app.patch("/api/preventiva-itens/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updatePreventivaItem(id, req.body);
      if (!updated) return res.status(404).json({ error: "Item não encontrado" });
      res.json(updated);
    } catch (error) {
      console.error("Erro ao atualizar item:", error);
      res.status(500).json({ error: "Erro ao atualizar item" });
    }
  });

  // === PREVENTIVA CHECKLIST ENDPOINTS ===

  app.get("/api/preventiva-checklist/duracao", async (req, res) => {
    try {
      const { tipo, tipoConjunto } = req.query;
      if (!tipo || !tipoConjunto) {
        return res.status(400).json({ error: "tipo e tipoConjunto são obrigatórios" });
      }
      const items = await storage.getPreventivaChecklist(String(tipo), String(tipoConjunto));
      const totalMinutos = items.filter(i => i.ativo).reduce((acc, i) => acc + (i.tempo || 0), 0);
      res.json({ tipo: String(tipo), tipoConjunto: String(tipoConjunto), totalMinutos });
    } catch (error) {
      console.error("Erro ao buscar duração:", error);
      res.status(500).json({ error: "Erro ao buscar duração" });
    }
  });

  app.get("/api/preventiva-checklist", async (req, res) => {
    try {
      const { tipo, tipoConjunto } = req.query;
      if (!tipo || !tipoConjunto) {
        return res.status(400).json({ error: "tipo e tipoConjunto são obrigatórios" });
      }
      const items = await storage.getPreventivaChecklist(String(tipo), String(tipoConjunto));
      res.json(items);
    } catch (error) {
      console.error("Erro ao buscar preventiva checklist:", error);
      res.status(500).json({ error: "Erro ao buscar checklist" });
    }
  });

  app.post("/api/preventiva-checklist", async (req, res) => {
    try {
      const { tipo, tipoConjunto, items } = req.body;
      if (!tipo || !tipoConjunto || !Array.isArray(items)) {
        return res.status(400).json({ error: "tipo, tipoConjunto e items são obrigatórios" });
      }
      const parsed = items.map((item: unknown, idx: number) => {
        const result = insertPreventivaChecklistSchema.safeParse(item);
        if (!result.success) {
          throw new Error(`Item ${idx} inválido: ${result.error.message}`);
        }
        return result.data;
      });
      const saved = await storage.setPreventivaChecklist(tipo, tipoConjunto, parsed);
      res.json(saved);
    } catch (error) {
      console.error("Erro ao salvar preventiva checklist:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Erro ao salvar checklist" });
    }
  });

  // Endpoint admin: valida PIN para liberar interface de ajuste de timer
  app.post("/api/admin/validate-pin", (req, res) => {
    const { pin } = req.body || {};
    const adminPin = process.env.ADMIN_PIN || "1911";
    if (pin === adminPin) {
      res.json({ ok: true });
    } else {
      res.status(403).json({ ok: false });
    }
  });

  // Endpoint admin: remove itens duplicados e zera timers presos de uma OS
  app.post("/api/admin/fix-os-itens/:osId", async (req, res) => {
    try {
      const { pin } = req.body || {};
      const adminPin = process.env.ADMIN_PIN || "1911";
      if (pin !== adminPin) {
        return res.status(403).json({ error: "Acesso negado" });
      }

      const osId = parseInt(req.params.osId);
      if (isNaN(osId)) return res.status(400).json({ error: "osId inválido" });

      // Busca todos os itens da OS
      const itens = await storage.getOSItens(osId);

      // Encontra duplicatas (mesma categoria + descricao), mantém o de menor ID
      const seen = new Map<string, number>();
      const toDelete: number[] = [];
      for (const item of itens) {
        const key = `${item.categoria}||${item.descricao}`;
        if (seen.has(key)) {
          // Se o item atual tem ID maior, é o duplicado — deleta ele
          toDelete.push(item.id);
        } else {
          seen.set(key, item.id);
        }
      }

      // Remove duplicatas
      let deletedCount = 0;
      for (const id of toDelete) {
        await storage.deleteOSItem(osId, id);
        deletedCount++;
      }

      // Zera inicio_timer em itens não executados que estão com timer preso
      const itensAtualizados = await storage.getOSItens(osId);
      let resetCount = 0;
      for (const item of itensAtualizados) {
        if (!item.executado && item.inicioTimer !== null && item.inicioTimer !== undefined) {
          await storage.updateOSItem(item.id, { inicioTimer: null });
          resetCount++;
        }
      }

      res.json({
        success: true,
        osId,
        duplicatasRemovidas: deletedCount,
        timersZerados: resetCount,
        idsRemovidos: toDelete,
      });
    } catch (error) {
      console.error("Erro no fix-os-itens:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Erro interno" });
    }
  });

  // === CONJUNTOS ENDPOINTS ===

  app.get("/api/conjuntos", async (_req, res) => {
    try {
      const lista = await storage.getAllConjuntos();

      // Resolver nomeConjunto para cada conjunto buscando o mais recente em agendamentos_preventiva
      const conjuntosComNome = await Promise.all(
        lista.map(async (c) => {
          // Busca agendamentos que contenham as mesmas placas do conjunto
          const placas = [c.placa1, c.placa2, c.placa3].filter((p): p is string => Boolean(p));

          // Constrói condições de busca cobrindo placa, placa2 e placa3 do agendamento
          const orConditions = placas.flatMap(p => [
            eq(agendamentosPreventiva.placa, p),
            eq(agendamentosPreventiva.placa2, p),
            eq(agendamentosPreventiva.placa3, p),
          ]);

          const candidatos = await db
            .select()
            .from(agendamentosPreventiva)
            .where(or(...orConditions))
            .orderBy(desc(agendamentosPreventiva.createdAt));

          // Filtrar os que realmente têm as mesmas placas
          const match = candidatos.find(ag => {
            const agPlacas = [ag.placa, ag.placa2, ag.placa3].filter((p): p is string => Boolean(p)).sort();
            const cPlacas = placas.slice().sort();
            return JSON.stringify(agPlacas) === JSON.stringify(cPlacas);
          });

          return {
            ...c,
            nomeConjunto: match?.nomeConjunto || null,
          };
        })
      );

      res.json(conjuntosComNome);
    } catch (error) {
      console.error("Erro ao buscar conjuntos:", error);
      res.status(500).json({ error: "Erro ao buscar conjuntos" });
    }
  });

  app.post("/api/conjuntos", async (req, res) => {
    try {
      const parsed = insertConjuntoSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const data = parsed.data;
      const p1 = data.placa1.toUpperCase();
      const p2 = data.placa2.toUpperCase();
      const p3 = data.placa3 ? data.placa3.toUpperCase() : null;

      const existing = await storage.getConjuntoByPlacas(p1, p2, p3);
      if (existing) {
        return res.status(400).json({ error: "Conjunto com estas placas já cadastrado" });
      }

      const conjunto = await storage.createConjunto({
        ...data,
        placa1: p1,
        placa2: p2,
        ...(p3 ? { placa3: p3 } : { placa3: null }),
      });
      res.status(201).json(conjunto);
    } catch (error) {
      console.error("Erro ao criar conjunto:", error);
      res.status(500).json({ error: "Erro ao criar conjunto" });
    }
  });

  app.put("/api/conjuntos/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const existing = await storage.getConjuntoById(id);
      if (!existing) return res.status(404).json({ error: "Conjunto não encontrado" });

      const parsed = insertConjuntoSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }
      const updated = await storage.updateConjunto(id, parsed.data);
      res.json(updated);
    } catch (error) {
      console.error("Erro ao atualizar conjunto:", error);
      res.status(500).json({ error: "Erro ao atualizar conjunto" });
    }
  });

  // === SEED ADMIN ===
  app.post("/api/admin/seed", async (req, res) => {
    try {
      const seedPath = join(process.cwd(), "seed.sql");
      if (!existsSync(seedPath)) {
        return res.status(404).json({ error: "seed.sql não encontrado" });
      }
      const sql = readFileSync(seedPath, "utf-8");
      const client = await (db as any).$client?.connect?.() ?? null;

      // Use pg Pool directly
      const { Pool } = (await import("pg")).default ?? await import("pg");
      const pool = new Pool({ connectionString: process.env.DATABASE_URL });
      const pgClient = await pool.connect();
      try {
        await pgClient.query(sql);
        res.json({ ok: true, message: "Banco populado com sucesso!" });
      } finally {
        pgClient.release();
        await pool.end();
      }
    } catch (error: any) {
      console.error("Erro ao executar seed:", error);
      res.status(500).json({ error: error.message ?? "Erro ao executar seed" });
    }
  });

  return httpServer;
}
