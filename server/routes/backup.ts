import { Router } from 'express';
import express from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth';
import { USER_ROLES, BACKUP_DEFAULTS } from '../constants/index.js';
import { getEnv } from '@/config/env';
import { container } from '@/core/container';

/**
 * Rutas de respaldos — solo administradores.
 * Se montan ANTES del express.json() global para poder aceptar archivos grandes.
 */
const router = Router();
const controller = container.backupController;

router.use(verificarToken, autorizarRol(USER_ROLES.ADMIN));

// Rutas de respaldo por archivo: el cuerpo llega crudo y el servidor lo parsea
// una sola vez (ver BackupController.parseRawBackup). Así el navegador no
// necesita cargar ni serializar el JSON completo.
const rawBodyParser = express.raw({ limit: getEnv('BACKUP_MAX_SIZE', BACKUP_DEFAULTS.MAX_SIZE), type: () => true });

router.post('/preview-file', rawBodyParser, controller.previewFile);
router.post('/restore-file', rawBodyParser, controller.restoreFile);

// Límite específico para backups
router.use(express.json({ limit: getEnv('BACKUP_MAX_SIZE', BACKUP_DEFAULTS.MAX_SIZE) }));

// GET /api/admin/backups — lista de respaldos guardados en el servidor
router.get('/', controller.list);

// POST /api/admin/backups — crea y guarda un respaldo en el servidor
router.post('/', controller.create);

// GET /api/admin/backups/export — descarga un respaldo al momento
router.get('/export', controller.exportBackup);

// GET /api/admin/backups/export-full — volcado completo con estructura (MySQL/MariaDB)
router.get('/export-full', controller.exportFull);

// POST /api/admin/backups/preview — valida un archivo y devuelve su resumen (sin aplicar)
router.post('/preview', controller.preview);

// POST /api/admin/backups/import — restaura desde un archivo subido
router.post('/import', controller.importBackup);

// GET /api/admin/backups/:file/download
router.get('/:file/download', controller.download);

// POST /api/admin/backups/:file/restore
router.post('/:file/restore', controller.restoreStored);

// DELETE /api/admin/backups/:file
router.delete('/:file', controller.remove);

export default router;
