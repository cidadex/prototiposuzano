CREATE TABLE IF NOT EXISTS "conjuntos" (
  "id" serial PRIMARY KEY NOT NULL,
  "placa1" varchar(10) NOT NULL,
  "placa2" varchar(10) NOT NULL,
  "placa3" varchar(10),
  "tipo_conjunto" text NOT NULL,
  "empresa" text NOT NULL,
  "transportadora" text DEFAULT '' NOT NULL,
  "ativo" boolean DEFAULT true NOT NULL,
  CONSTRAINT "conjuntos_placas_unique" UNIQUE ("placa1", "placa2", "placa3")
);
