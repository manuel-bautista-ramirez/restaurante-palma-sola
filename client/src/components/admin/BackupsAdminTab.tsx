'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { api, isNetworkOrServerError, type BackupFileInfo, type BackupPreview } from '@/services/api';
import ModalPortal from '@/components/ui/ModalPortal';

const TABLE_LABELS: Record<string, string> = {
  usuarios: 'Usuarios',
  mesas: 'Mesas',
  categorias: 'Categorías',
  productos: 'Productos',
  pedidos: 'Pedidos',
  pedido_items: 'Partidas de pedidos',
  cuentas: 'Cuentas',
  pagos: 'Pagos',
  inventario: 'Inventario',
  configuracion: 'Configuración',
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

type PendingRestore =
  | { kind: 'file'; name: string; file: File; preview: BackupPreview }
  | { kind: 'stored'; info: BackupFileInfo };

export default function BackupsAdminTab() {
  const [backups, setBackups] = useState<BackupFileInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [label, setLabel] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [toDelete, setToDelete] = useState<BackupFileInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const flash = (msg: string, isError = false) => {
    if (isError) {
      setError(msg);
      setMessage('');
    } else {
      setMessage(msg);
      setError('');
    }
    setTimeout(() => {
      setMessage('');
      setError('');
    }, 5000);
  };

  const MIN_LOAD_MS = 3000;

  const load = useCallback(async () => {
    const startedAt = Date.now();
    try {
      setLoading(true);
      const data = await api.listBackups();
      // Mantener la animación de carga un mínimo de 3s para que sea visible
      const restante = MIN_LOAD_MS - (Date.now() - startedAt);
      if (restante > 0) await new Promise((r) => setTimeout(r, restante));
      setBackups(data);
      setLastUpdate(new Date());
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        flash(err instanceof Error ? err.message : 'Error al cargar respaldos', true);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownloadNow = async (full = false) => {
    setBusy(full ? 'download-full' : 'download');
    try {
      await api.downloadBackup(undefined, full);
      flash(full ? 'Respaldo completo (MySQL/MariaDB) descargado.' : 'Respaldo descargado en tu equipo.');
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        flash(err instanceof Error ? err.message : 'Error al descargar', true);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleCreate = async () => {
    setBusy('create');
    try {
      await api.createBackup(label.trim() || undefined);
      setLabel('');
      flash('Respaldo guardado en el servidor.');
      await load();
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        flash(err instanceof Error ? err.message : 'Error al crear respaldo', true);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/\.sql$/i.test(file.name)) {
      flash('Selecciona un archivo de respaldo .sql', true);
      return;
    }
    setBusy('preview');
    try {
      // El servidor recibe y parsea el archivo: el navegador no lo carga en memoria
      const preview = await api.previewBackupFile(file);
      setConfirmText('');
      setPending({ kind: 'file', name: file.name, file, preview });
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Archivo inválido', true);
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pending) return;
    setBusy('restore');
    try {
      const result =
        pending.kind === 'file'
          ? await api.importBackupFile(pending.file)
          : await api.restoreStoredBackup(pending.info.file);
      setPending(null);
      flash(
        `${result.message} ${result.insertedRows} registros en ${result.restoredTables} tablas.`
      );
      await load();
      // Los datos cambiaron por completo: recargar para refrescar sesión y vistas
      setTimeout(() => window.location.reload(), 2500);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Error al restaurar', true);
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setBusy('delete');
    try {
      await api.deleteBackup(toDelete.file);
      setToDelete(null);
      flash('Respaldo eliminado.');
      await load();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Error al eliminar', true);
    } finally {
      setBusy(null);
    }
  };

  const previewTables =
    pending?.kind === 'file' ? pending.preview.tables.filter((t) => t.rows > 0) : [];

  return (
    <section className="flex-1 flex flex-col min-h-0 pt-2 gap-3">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-3 flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 shrink-0">
          <Icon icon="solar:database-bold" className="text-base" />
        </div>
        <div>
          <h2 className="text-base font-bold">Respaldos de la base de datos</h2>
          <p className="text-xs text-slate-400">
            Descarga una copia de toda la información o restaura el sistema desde un respaldo anterior.
          </p>
        </div>
      </div>

      {(message || (error && !isNetworkOrServerError(error))) && (
        <div
          role="status"
          className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
            error ? 'border-rose-800 bg-rose-950/40 text-rose-300' : 'border-emerald-800 bg-emerald-950/40 text-emerald-300'
          }`}
        >
          <Icon icon={error ? 'solar:danger-circle-bold' : 'solar:check-circle-bold'} className="text-sm shrink-0 mt-0.5" />
          <span>{error || message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Descargar */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Icon icon="solar:download-square-bold" className="text-2xl text-emerald-400" />
            <div>
              <h3 className="text-sm font-black">Descargar respaldo</h3>
              <p className="text-[11px] text-slate-400">Guarda un archivo .sql en esta computadora o en una USB.</p>
            </div>
          </div>
          <button
            id="backup-download-now"
            type="button"
            onClick={() => handleDownloadNow()}
            disabled={busy !== null}
            className="mt-auto rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-4 py-2 text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Icon icon={busy === 'download' ? 'solar:spinner-line' : 'solar:download-bold'} className={busy === 'download' ? 'animate-spin' : ''} />
            Descargar ahora
          </button>
          <button
            id="backup-download-full"
            type="button"
            onClick={() => handleDownloadNow(true)}
            disabled={busy !== null}
            className="rounded-lg border border-emerald-700/60 hover:bg-emerald-950/40 disabled:opacity-50 px-4 py-2 text-[11px] font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Icon icon={busy === 'download-full' ? 'solar:spinner-line' : 'solar:database-bold'} className={busy === 'download-full' ? 'animate-spin' : ''} />
            Completo MySQL/MariaDB
          </button>
          <p className="text-[10px] text-slate-500 -mt-1">Con estructura, importable directo en MySQL o MariaDB.</p>
        </div>

        {/* Guardar en servidor */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Icon icon="solar:server-square-bold" className="text-2xl text-sky-400" />
            <div>
              <h3 className="text-sm font-black">Guardar en el servidor</h3>
              <p className="text-[11px] text-slate-400">Máximo 5 respaldos; al crear uno nuevo se elimina el más antiguo.</p>
            </div>
          </div>
          <input
            id="backup-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            maxLength={80}
            placeholder="Nota opcional (ej. Cierre de mes)"
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-sky-500"
          />
          <button
            id="backup-create"
            type="button"
            onClick={handleCreate}
            disabled={busy !== null}
            className="rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Icon icon={busy === 'create' ? 'solar:spinner-line' : 'solar:add-circle-bold'} className={busy === 'create' ? 'animate-spin' : ''} />
            Crear respaldo
          </button>
        </div>

        {/* Cargar archivo */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFile(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border-2 border-dashed p-4 flex flex-col gap-3 transition ${
            dragOver ? 'border-amber-400 bg-amber-950/30' : 'border-slate-700 bg-slate-900/90'
          }`}
        >
          <div className="flex items-center gap-2">
            <Icon icon="solar:upload-square-bold" className="text-2xl text-amber-400" />
            <div>
              <h3 className="text-sm font-black">Cargar respaldo</h3>
              <p className="text-[11px] text-slate-400">Arrastra aquí un archivo .sql o selecciónalo.</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            id="backup-file-input"
            type="file"
            accept=".sql,text/sql,application/sql"
            className="hidden"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <button
            id="backup-upload"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy !== null}
            className="mt-auto rounded-lg border border-amber-500/60 bg-amber-950/40 hover:bg-amber-900/50 text-amber-200 disabled:opacity-50 px-4 py-2 text-xs font-black flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Icon icon={busy === 'preview' ? 'solar:spinner-line' : 'solar:folder-open-bold'} className={busy === 'preview' ? 'animate-spin' : ''} />
            Seleccionar archivo
          </button>
        </div>
      </div>

      {/* Lista de respaldos del servidor */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/90 flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800">
          <h3 className="text-xs font-black flex items-center gap-2">
            <Icon icon="solar:archive-bold" className="text-slate-400" />
            Respaldos guardados ({backups.length})
            {lastUpdate && !loading && (
              <span className="text-[9px] font-medium text-slate-500">
                · actualizado {lastUpdate.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </h3>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex shrink-0 items-center gap-2 self-start rounded-lg border border-slate-700/80 bg-slate-800 px-2.5 py-1.5 text-[10px] font-bold text-slate-200 shadow-md transition hover:bg-slate-700 hover:text-white active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-slate-800 disabled:hover:text-slate-200 sm:self-auto"
          >
            <Icon
              icon="solar:refresh-bold"
              className={`w-4 h-4 text-emerald-400 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Actualizar</span>
          </button>
        </div>

        <div className="overflow-y-auto divide-y divide-slate-800">
          {loading && (
            <div className="relative overflow-hidden px-4 py-2.5 border-b border-sky-500/20 bg-sky-950/20">
              <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-sky-400/40 to-transparent animate-refresh-sweep" />
              <div className="relative flex items-center justify-center gap-2 text-[11px] font-bold text-sky-300">
                <Icon icon="solar:restart-bold" className="text-sm animate-spin" />
                <span>Actualizando respaldos...</span>
              </div>
            </div>
          )}
          {loading && backups.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-400">Cargando respaldos...</p>
          ) : backups.length === 0 ? (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <Icon icon="solar:box-minimalistic-broken" className="text-3xl mx-auto text-slate-600" />
              <p className="text-xs">Aún no hay respaldos guardados en el servidor.</p>
            </div>
          ) : (
            backups.map((b, idx) => {
              const isSafety = b.file.startsWith('antes-de-restaurar');
              return (
                <div
                  key={`${b.file}-${lastUpdate?.getTime() ?? 0}`}
                  className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 hover:bg-slate-800/30 animate-list-row-in"
                  style={{ animationDelay: `${Math.min(idx * 40, 240)}ms` }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <Icon
                      icon={isSafety ? 'solar:shield-check-bold' : 'solar:file-text-bold'}
                      className={`text-xl shrink-0 ${isSafety ? 'text-amber-400' : 'text-sky-400'}`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {formatDate(b.createdAt)}
                        <span
                          className={`ml-2 px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-wide border ${
                            b.file.startsWith('auto_')
                              ? 'bg-sky-950/60 text-sky-300 border-sky-700/50'
                              : 'bg-emerald-950/60 text-emerald-300 border-emerald-700/50'
                          }`}
                        >
                          {b.file.startsWith('auto_') ? 'Automático' : 'Manual'}
                        </span>
                        {b.label && <span className="ml-2 font-medium text-slate-400">· {b.label}</span>}
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono truncate">
                        {b.file} · {formatSize(b.size)} · {b.rows.toLocaleString('es-MX')} registros
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      title="Descargar"
                      onClick={() => api.downloadBackup(b.file).catch((err) => flash(err.message, true))}
                      className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] font-bold text-slate-300 hover:bg-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      <Icon icon="solar:download-bold" />
                      <span className="hidden md:inline">Descargar</span>
                    </button>
                    <button
                      type="button"
                      title="Restaurar"
                      onClick={() => {
                        setConfirmText('');
                        setPending({ kind: 'stored', info: b });
                      }}
                      disabled={busy !== null}
                      className="rounded-lg border border-amber-600/60 bg-amber-950/30 px-2.5 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-900/40 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Icon icon="solar:restart-bold" />
                      <span className="hidden md:inline">Restaurar</span>
                    </button>
                    <button
                      type="button"
                      title="Eliminar"
                      onClick={() => setToDelete(b)}
                      disabled={busy !== null}
                      className="rounded-lg border border-slate-700 px-2 py-1.5 text-[11px] text-slate-400 hover:text-rose-300 hover:border-rose-700 cursor-pointer disabled:opacity-50"
                    >
                      <Icon icon="solar:trash-bin-trash-bold" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* MODAL CONFIRMAR RESTAURACIÓN */}
      {pending && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && busy !== 'restore') setPending(null);
            }}
          >
            <div role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl border border-amber-700/60 bg-slate-900 p-5 shadow-2xl text-white space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <Icon icon="solar:danger-triangle-bold" className="text-xl" />
                </div>
                <div>+
                  <h3 className="text-base font-black">Restaurar respaldo</h3>
                  <p className="text-xs text-slate-400">
                    Se reemplazará <strong className="text-amber-300">toda la información actual</strong> (pedidos, ventas, menú, usuarios…) por la del respaldo.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs space-y-1.5">
                <p className="flex justify-between gap-2">
                  <span className="text-slate-400">Archivo</span>
                  <span className="font-mono truncate">{pending.kind === 'file' ? pending.name : pending.info.file}</span>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-slate-400">Fecha del respaldo</span>
                  <span className="font-bold">
                    {formatDate(pending.kind === 'file' ? pending.preview.createdAt : pending.info.createdAt)}
                  </span>
                </p>
                <p className="flex justify-between gap-2">
                  <span className="text-slate-400">Registros</span>
                  <span className="font-bold">
                    {(pending.kind === 'file' ? pending.preview.totalRows : pending.info.rows).toLocaleString('es-MX')}
                  </span>
                </p>
                {previewTables.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1.5 border-t border-slate-800">
                    {previewTables.map((t) => (
                      <span key={t.name} className="rounded-md bg-slate-800 border border-slate-700 px-1.5 py-0.5 text-[10px]">
                        {TABLE_LABELS[t.name] || t.name}: <strong>{t.rows}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-400 flex items-start gap-1.5">
                <Icon icon="solar:shield-check-bold" className="text-emerald-400 text-sm shrink-0" />
                Antes de restaurar se guardará automáticamente una copia del estado actual, por si necesitas volver atrás.
              </p>

              <label className="block text-xs text-slate-300">
                Escribe <strong className="text-amber-300 font-mono">RESTAURAR</strong> para confirmar
                <input
                  id="backup-confirm-input"
                  autoFocus
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono uppercase text-white outline-none focus:border-amber-500"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPending(null)}
                  disabled={busy === 'restore'}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  id="backup-confirm-restore"
                  type="button"
                  onClick={handleConfirmRestore}
                  disabled={confirmText.trim().toUpperCase() !== 'RESTAURAR' || busy === 'restore'}
                  className="rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 text-xs font-black flex items-center gap-2 cursor-pointer"
                >
                  <Icon icon={busy === 'restore' ? 'solar:spinner-line' : 'solar:restart-bold'} className={busy === 'restore' ? 'animate-spin' : ''} />
                  Restaurar ahora
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* MODAL CONFIRMAR ELIMINACIÓN */}
      {toDelete && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setToDelete(null);
            }}
          >
            <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-3xl border border-slate-700 bg-slate-900 p-5 shadow-2xl text-white space-y-4">
              <h3 className="text-base font-black flex items-center gap-2">
                <Icon icon="solar:trash-bin-trash-bold" className="text-rose-400" />
                Eliminar respaldo
              </h3>
              <p className="text-xs text-slate-400">
                ¿Eliminar <span className="font-mono text-slate-200">{toDelete.file}</span>? Esta acción no se puede deshacer.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setToDelete(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy === 'delete'}
                  className="rounded-lg bg-rose-600 hover:bg-rose-500 px-4 py-2 text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </section>
  );
}
