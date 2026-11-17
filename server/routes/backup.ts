import express, { Router, Request, Response } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth';
import {
  BackupError,
  buildFileName,
  createBackupDocument,
  deleteStoredBackup,
  listStoredBackups,
  readStoredBackup,
  resolveStoredFile,
  restoreBackupDocument,
  saveBackupToDisk,
  summarize,
  validateBackup,
} from '../services/backup.service.js';

/**
 * Rutas de respaldos — solo administradores.
 * Se montan ANTES del express.json() global para poder aceptar archivos grandes.
 */
const router = Router();

router.use(verificarToken, autorizarRol('administrador'));
// Límite específico para backups: 100MB (reducido de 200MB)
router.use(express.json({ limit: process.env.BACKUP_MAX_SIZE || '100mb' }));

const handle =
  (fn: (req: Request, res: Response) => Promise<unknown> | unknown) =>
  async (req: Request, res: Response) => {
    try {
      await fn(req, res);
    } catch (err: any) {
      const status = err instanceof BackupError ? err.statusCode : 500;
      console.error('❌ Error en respaldos:', err?.message);
      res.status(status).json({ message: err?.message || 'Error al procesar el respaldo' });
    }
  };

// GET /api/admin/backups — lista de respaldos guardados en el servidor
router.get('/', handle((_req, res) => res.json(listStoredBackups())));

// POST /api/admin/backups — crea y guarda un respaldo en el servidor
router.post(
  '/',
  handle(async (req, res) => {
    const info = await saveBackupToDisk('respaldo', typeof req.body?.label === 'string' ? req.body.label : undefined);
    res.status(201).json(info);
  })
);

// GET /api/admin/backups/export — descarga un respaldo al momento
router.get(
  '/export',
  handle(async (_req, res) => {
    const doc = await createBackupDocument('Descarga manual');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${buildFileName()}"`);
    res.send(JSON.stringify(doc));
  })
);

// POST /api/admin/backups/preview — valida un archivo y devuelve su resumen (sin aplicar)
router.post(
  '/preview',
  handle((req, res) => {
    validateBackup(req.body);
    res.json(summarize(req.body));
  })
);

// POST /api/admin/backups/import — restaura desde un archivo subido
router.post(
  '/import',
  handle(async (req, res) => {
    validateBackup(req.body);
    const safety = await saveBackupToDisk('antes-de-restaurar', 'Automático antes de restaurar');
    const result = await restoreBackupDocument(req.body);
    res.json({ message: 'Respaldo restaurado correctamente.', safetyBackup: safety.file, ...result });
  })
);

// GET /api/admin/backups/:file/download
router.get(
  '/:file/download',
  handle((req, res) => {
    const full = resolveStoredFile(String(req.params.file));
    res.download(full, String(req.params.file));
  })
);

// POST /api/admin/backups/:file/restore
router.post(
  '/:file/restore',
  handle(async (req, res) => {
    const doc = readStoredBackup(String(req.params.file));
    validateBackup(doc);
    const safety = await saveBackupToDisk('antes-de-restaurar', 'Automático antes de restaurar');
    const result = await restoreBackupDocument(doc);
    res.json({ message: 'Respaldo restaurado correctamente.', safetyBackup: safety.file, ...result });
  })
);

// DELETE /api/admin/backups/:file
router.delete(
  '/:file',
  handle((req, res) => {
    deleteStoredBackup(String(req.params.file));
    res.json({ message: 'Respaldo eliminado.' });
  })
);

export default router;
