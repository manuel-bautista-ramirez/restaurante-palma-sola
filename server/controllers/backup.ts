import { Request, Response, NextFunction } from 'express';
import { HTTP_STATUS, BACKUP_MESSAGES, BACKUP_DEFAULTS } from '../constants/index.js';
import {
    BackupError,
    buildFileName,
    createBackupDocument,
    deleteStoredBackup,
    dumpToSql,
    dumpToStandaloneSql,
    listStoredBackups,
    parseSqlDump,
    readStoredBackup,
    resolveStoredFile,
    restoreBackupDocument,
    saveBackupToDisk,
    summarize,
    validateBackup,
} from '../services/backup.service.js';

/**
 * Controlador de respaldos — solo administradores (el rol se aplica en routes).
 * Traduce HTTP <-> servicio de respaldos; no contiene lógica de dominio.
 */
export class BackupController {
    /** POST /preview-file — cuerpo crudo JSON validado y resumido. */
    previewFile = (req: Request, res: Response, next: NextFunction) => {
        try {
            const doc = this.parseRawBackup(req);
            validateBackup(doc);
            res.json(summarize(doc));
        } catch (err) {
            next(err);
        }
    };

    /** POST /restore-file — restaura desde un respaldo subido como cuerpo crudo. */
    restoreFile = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const doc = this.parseRawBackup(req);
            validateBackup(doc);
            const result = await restoreBackupDocument(doc);
            res.json({ message: BACKUP_MESSAGES.RESTORE_OK, ...result });
        } catch (err) {
            next(err);
        }
    };

    /** GET / — lista de respaldos guardados en el servidor. */
    list = (_req: Request, res: Response, next: NextFunction) => {
        try {
            res.json(listStoredBackups());
        } catch (err) {
            next(err);
        }
    };

    /** POST / — crea y guarda un respaldo en el servidor. */
    create = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const label = typeof req.body?.label === 'string' && req.body.label.trim()
                ? req.body.label.trim()
                : 'Respaldo manual';
            const info = await saveBackupToDisk(BACKUP_DEFAULTS.FILE_PREFIX, label);
            res.status(HTTP_STATUS.CREATED).json(info);
        } catch (err) {
            next(err);
        }
    };

    /** GET /export — descarga un respaldo generado al momento. */
    exportBackup = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const doc = await createBackupDocument(BACKUP_DEFAULTS.EXPORT_LABEL);
            res.setHeader('Content-Type', 'application/sql; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${buildFileName()}"`);
            res.send(dumpToSql(doc));
        } catch (err) {
            next(err);
        }
    };

    /** GET /export-full — volcado completo con estructura, importable en MySQL/MariaDB. */
    exportFull = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const doc = await createBackupDocument(BACKUP_DEFAULTS.EXPORT_LABEL);
            res.setHeader('Content-Type', 'application/sql; charset=utf-8');
            res.setHeader('Content-Disposition', `attachment; filename="${buildFileName('respaldo-completo')}"`);
            res.send(dumpToStandaloneSql(doc));
        } catch (err) {
            next(err);
        }
    };

    /** POST /preview — valida un archivo y devuelve su resumen (sin aplicar). */
    preview = (req: Request, res: Response, next: NextFunction) => {
        try {
            validateBackup(req.body);
            res.json(summarize(req.body));
        } catch (err) {
            next(err);
        }
    };

    /** POST /import — restaura desde un archivo JSON en el body. */
    importBackup = async (req: Request, res: Response, next: NextFunction) => {
        try {
            validateBackup(req.body);
            const result = await restoreBackupDocument(req.body);
            res.json({ message: BACKUP_MESSAGES.RESTORE_OK, ...result });
        } catch (err) {
            next(err);
        }
    };

    /** GET /:file/download */
    download = (req: Request, res: Response, next: NextFunction) => {
        try {
            const file = String(req.params.file);
            res.download(resolveStoredFile(file), file);
        } catch (err) {
            next(err);
        }
    };

    /** POST /:file/restore */
    restoreStored = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const doc = readStoredBackup(String(req.params.file));
            validateBackup(doc);
            const result = await restoreBackupDocument(doc);
            res.json({ message: BACKUP_MESSAGES.RESTORE_OK, ...result });
        } catch (err) {
            next(err);
        }
    };

    /** DELETE /:file */
    remove = (req: Request, res: Response, next: NextFunction) => {
        try {
            deleteStoredBackup(String(req.params.file));
            res.json({ message: BACKUP_MESSAGES.DELETE_OK });
        } catch (err) {
            next(err);
        }
    };

    /** El cuerpo llega crudo (express.raw) y se parsea una sola vez aquí.
     *  Acepta documento JSON o volcado .sql — ambos se normalizan a BackupDocument. */
    private parseRawBackup(req: Request): unknown {
        const text = req.body.toString('utf8');
        try {
            return JSON.parse(text);
        } catch {
            try {
                return parseSqlDump(text);
            } catch (sqlErr) {
                if (sqlErr instanceof BackupError) throw sqlErr;
                throw new BackupError(BACKUP_MESSAGES.INVALID_BACKUP_FILE, HTTP_STATUS.BAD_REQUEST);
            }
        }
    }
}
