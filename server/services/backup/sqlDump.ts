import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { BackupError, type BackupDocument, type BackupRows } from './types.js';
import { BACKUP_FORMAT, BACKUP_VERSION } from './document.js';
import { BACKUP_MESSAGES } from '../../constants/index.js';

/**
 * Volcado SQL portable de un BackupDocument.
 *
 * Formato: comentarios de cabecera con metadatos + un INSERT por fila.
 * No incluye DDL: el esquema lo gestionan las migraciones; el restore
 * inserta sobre la estructura existente (mismo contrato que el JSON).
 *
 * Escape de literales compatible con MySQL: \ -> \\ y ' -> ''.
 * El parser revierte exactamente ese escape, por lo que el round-trip
 * es fiel independientemente del motor activo.
 */

const IDENT_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const INSERT_RE = /^INSERT INTO `([^`]+)` \(([^)]*)\) VALUES \((.*)\);$/;

type SqlLiteral = string | number | null;

function quoteIdent(name: string): string {
  if (!IDENT_RE.test(name)) throw new BackupError(BACKUP_MESSAGES.DAMAGED_TABLE(name));
  return `\`${name}\``;
}

function serializeLiteral(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (value instanceof Date) return quoteString(value.toISOString());
  if (typeof value === 'object') return quoteString(JSON.stringify(value));
  return quoteString(String(value));
}

function quoteString(s: string): string {
  return `'${s.replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

export function dumpToSql(doc: BackupDocument): string {
  const lines = headerLines(doc);
  appendTableInserts(lines, doc);
  return lines.join('\n') + '\n';
}

function headerLines(doc: BackupDocument): string[] {
  return [
    `-- ${BACKUP_FORMAT}`,
    `-- format: ${BACKUP_FORMAT}`,
    `-- version: ${BACKUP_VERSION}`,
    `-- created-at: ${doc.createdAt}`,
    `-- engine: ${doc.engine}`,
    ...(doc.label ? [`-- label: ${doc.label}`] : []),
    '',
  ];
}

function appendTableInserts(lines: string[], doc: BackupDocument): void {
  for (const [table, rows] of Object.entries(doc.tables)) {
    // Unión de claves de todas las filas: una fila puede tener columnas
    // que otra no tiene (se insertan como NULL).
    const cols: string[] = [];
    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (!cols.includes(key)) cols.push(key);
      }
    }
    lines.push(`-- table: ${table}`);
    if (!cols.length) continue; // tabla vacía: el marcador la conserva en el parse
    const colList = cols.map(quoteIdent).join(', ');
    for (const row of rows) {
      const values = cols.map((c) => serializeLiteral(row[c]));
      lines.push(`INSERT INTO ${quoteIdent(table)} (${colList}) VALUES (${values.join(', ')});`);
    }
  }
}

// ==========================================
// VOLCADO COMPLETO (MySQL / MariaDB)
// ==========================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Esquema MySQL mantenido del proyecto (misma sintaxis para MariaDB)
const MYSQL_SCHEMA_PATH = path.join(__dirname, '..', '..', '..', 'database', 'init.sql');

interface MysqlSchema {
  preamble: string;
  tables: Map<string, string>;
  indexes: Array<{ table: string; sql: string }>;
}

let schemaCache: MysqlSchema | null = null;

/** Divide init.sql en preámbulo (CREATE DATABASE/USE), CREATE TABLE por tabla e índices. */
function loadMysqlSchema(): MysqlSchema {
  if (schemaCache) return schemaCache;

  const sql = fs.readFileSync(MYSQL_SCHEMA_PATH, 'utf8');
  const firstCreate = sql.search(/CREATE\s+TABLE/i);
  const preamble = firstCreate === -1 ? '' : sql.slice(0, firstCreate);

  const tables = new Map<string, string>();
  const tableRe = /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(\w+)[\s\S]*?ENGINE[^;]*;/gi;
  let m: RegExpExecArray | null;
  while ((m = tableRe.exec(sql))) tables.set(m[1], m[0].trim());

  const indexes: Array<{ table: string; sql: string }> = [];
  const indexRe = /CREATE\s+(?:UNIQUE\s+)?INDEX[\s\S]*?;/gi;
  while ((m = indexRe.exec(sql))) {
    const onMatch = m[0].match(/\bON\s+(\w+)\s*\(/i);
    if (onMatch) indexes.push({ table: onMatch[1], sql: m[0].trim() });
  }

  schemaCache = { preamble, tables, indexes };
  return schemaCache;
}

/**
 * Volcado standalone para importar directo en MySQL o MariaDB:
 *   mysql -u root -p < respaldo_completo.sql
 *
 * Incluye CREATE DATABASE/USE, DROP TABLE + CREATE TABLE del esquema
 * (init.sql) e índices, seguidos de los INSERTs de datos.
 * FOREIGN_KEY_CHECKS se desactiva durante la carga.
 */
export function dumpToStandaloneSql(doc: BackupDocument): string {
  const schema = loadMysqlSchema();
  const lines: string[] = [
    `-- ${BACKUP_FORMAT} (volcado completo MySQL/MariaDB)`,
    `-- format: ${BACKUP_FORMAT}`,
    `-- version: ${BACKUP_VERSION}`,
    `-- created-at: ${doc.createdAt}`,
    `-- engine: ${doc.engine}`,
    `-- standalone: true`,
    ...(doc.label ? [`-- label: ${doc.label}`] : []),
    '',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
  ];

  if (schema.preamble.trim()) lines.push(schema.preamble.trim(), '');

  for (const table of Object.keys(doc.tables)) {
    lines.push(`DROP TABLE IF EXISTS ${quoteIdent(table)};`);
    const ddl = schema.tables.get(table);
    if (ddl) lines.push(ddl);
    else lines.push(`-- tabla "${table}" sin DDL en init.sql: solo se insertan datos`);
    lines.push('');
  }

  for (const idx of schema.indexes) {
    if (Object.prototype.hasOwnProperty.call(doc.tables, idx.table)) {
      lines.push(idx.sql);
    }
  }

  lines.push('');
  appendTableInserts(lines, doc);
  lines.push('SET FOREIGN_KEY_CHECKS = 1;', '');

  return lines.join('\n');
}

/**
 * Convierte un volcado .sql de vuelta a BackupDocument.
 * Lanza BackupError si el archivo no tiene la cabecera esperada
 * o contiene sintaxis que el parser no reconoce.
 */
export function parseSqlDump(text: string): BackupDocument {
  const lines = text.split(/\r?\n/);
  const meta: Record<string, string> = {};

  let i = 0;
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('--')) break;
    const m = line.match(/^-- ([a-z-]+):\s*(.*)$/);
    if (m) meta[m[1]] = m[2];
  }

  if (meta.format !== BACKUP_FORMAT) throw new BackupError(BACKUP_MESSAGES.WRONG_FORMAT);
  if (meta['created-at'] === undefined) throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);

  const tables: BackupRows = {};
  let inDdl = false; // dentro de una sentencia CREATE TABLE multilínea
  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (inDdl) {
      if (line.includes(';')) inDdl = false;
      continue;
    }
    const tableMark = line.match(/^-- table: (.+)$/);
    if (tableMark) {
      tables[tableMark[1]] ??= [];
      continue;
    }
    if (line.startsWith('--')) continue; // comentarios del volcado
    // Volcados standalone incluyen DDL (CREATE/DROP/SET/USE): se ignoran,
    // el restore siempre trabaja sobre el esquema existente.
    if (/^(SET|DROP|CREATE|USE)\b/i.test(line)) {
      inDdl = !line.includes(';');
      continue;
    }
    parseInsertLine(line, tables);
  }

  if (!Object.keys(tables).length) throw new BackupError(BACKUP_MESSAGES.NO_TABLES);
  if (!Array.isArray(tables.usuarios) || tables.usuarios.length === 0) {
    throw new BackupError(BACKUP_MESSAGES.NO_USERS);
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: meta['created-at'],
    engine: meta.engine === 'mysql' ? 'mysql' : 'sqlite',
    label: meta.label || undefined,
    tables,
  };
}

function parseInsertLine(line: string, tables: BackupRows): void {
  const m = line.match(INSERT_RE);
  if (!m) throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);

  const [, table, colsRaw, valuesRaw] = m;
  const cols = colsRaw.split(',').map((c) => c.trim().replace(/^`|`$/g, ''));
  const values = parseValues(valuesRaw);

  if (values.length !== cols.length) throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);

  const row: Record<string, unknown> = {};
  cols.forEach((c, idx) => {
    row[c] = values[idx];
  });
  (tables[table] ??= []).push(row);
}

/** Parsea la lista de literales de un VALUES (...), tolerando comas dentro de strings. */
function parseValues(raw: string): SqlLiteral[] {
  const values: SqlLiteral[] = [];
  let pos = 0;

  while (pos < raw.length) {
    while (raw[pos] === ' ' || raw[pos] === '\t') pos++;
    if (pos >= raw.length) break;

    const ch = raw[pos];
    if (ch === "'") {
      const parsed = parseQuotedString(raw, pos);
      values.push(parsed.value);
      pos = parsed.next;
    } else {
      const end = findLiteralEnd(raw, pos);
      const token = raw.slice(pos, end).trim();
      values.push(parseBareLiteral(token));
      pos = end;
    }

    while (raw[pos] === ' ' || raw[pos] === '\t') pos++;
    if (raw[pos] === ',') pos++;
    else if (pos < raw.length) throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);
  }

  return values;
}

function parseQuotedString(raw: string, start: number): { value: string; next: number } {
  let out = '';
  let i = start + 1;
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      out += raw[i + 1];
      i += 2;
      continue;
    }
    if (ch === "'") {
      if (raw[i + 1] === "'") {
        out += "'";
        i += 2;
        continue;
      }
      return { value: out, next: i + 1 };
    }
    out += ch;
    i++;
  }
  throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);
}

function findLiteralEnd(raw: string, start: number): number {
  const comma = raw.indexOf(',', start);
  return comma === -1 ? raw.length : comma;
}

function parseBareLiteral(token: string): SqlLiteral {
  if (token === 'NULL') return null;
  if (token === 'TRUE') return 1;
  if (token === 'FALSE') return 0;
  const num = Number(token);
  if (token !== '' && Number.isFinite(num)) return num;
  throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);
}
