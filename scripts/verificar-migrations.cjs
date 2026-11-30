// Verifica as migrations pendentes sem modificar arquivos ou acessar o banco.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const mobileRoot = path.resolve(__dirname, "..");
const pendingDir = path.join(mobileRoot, "database", "para_integrar_no_backend");
const migrationPattern = /^(\d{14})_[a-z0-9_]+\.sql$/;

function listMigrations(directory) {
  const files = fs.readdirSync(directory).filter((name) => name.endsWith(".sql"));
  const byVersion = new Map();
  for (const name of files) {
    const match = name.match(migrationPattern);
    if (!match) throw new Error(`Nome de migration inválido: ${name}`);
    if (byVersion.has(match[1])) {
      throw new Error(`Versão de migration duplicada: ${match[1]}`);
    }
    byVersion.set(match[1], {
      name,
      digest: crypto.createHash("sha256")
        .update(fs.readFileSync(path.join(directory, name))).digest("hex"),
    });
  }
  return byVersion;
}

function resolveBackend(arg) {
  const given = path.resolve(arg);
  const candidates = [
    given,
    path.join(given, "backend", "supabase", "migrations"),
    path.join(given, "supabase", "migrations"),
  ];
  const folder = candidates.find((candidate) => fs.existsSync(candidate) &&
    fs.statSync(candidate).isDirectory() &&
    fs.readdirSync(candidate).some((name) => name.endsWith(".sql")));
  if (!folder) throw new Error(`Pasta de migrations do backend não encontrada em: ${given}`);
  return folder;
}

try {
  const pending = listMigrations(pendingDir);
  console.log(`${pending.size} migrations do MOBILE aguardando revisão no backend.`);

  const index = process.argv.indexOf("--backend");
  if (index === -1) {
    console.log("Para comparar com o WEB: npm run db:check -- --backend <pasta-do-backend>");
    console.log("Nenhum SQL foi executado ou copiado.");
    process.exit(0);
  }
  if (!process.argv[index + 1]) throw new Error("Informe o caminho após --backend.");
  const backendPath = resolveBackend(process.argv[index + 1]);
  const existing = listMigrations(backendPath);
  let pendingCount = 0;
  let integratedCount = 0;
  let conflictingCount = 0;

  for (const [version, migration] of pending) {
    const match = existing.get(version);
    if (!match) {
      console.log(`PENDENTE  ${migration.name}`);
      pendingCount++;
    } else if (match.name === migration.name && match.digest === migration.digest) {
      console.log(`IGUAL     ${migration.name}`);
      integratedCount++;
    } else {
      console.error(`CONFLITO  ${migration.name} / ${match.name}`);
      conflictingCount++;
    }
  }

  console.log(`WEB: ${existing.size} | pendentes: ${pendingCount} | iguais: ${integratedCount} | conflitos: ${conflictingCount}`);
  console.log("Leitura somente. Nenhum arquivo ou banco foi modificado.");
  if (conflictingCount) process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
