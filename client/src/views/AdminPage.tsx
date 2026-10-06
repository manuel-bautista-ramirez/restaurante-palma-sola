'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { api, type AdminUser, type UserInfo } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import MenuAdminTab from '@/components/admin/MenuAdminTab';
import ModalPortal from '@/components/ui/ModalPortal';

type Tab = 'menu' | 'usuarios' | 'permisos' | 'sistema' | 'restaurante';
type Health = Awaited<ReturnType<typeof api.getAdminHealth>>;

const roles: UserInfo['rol'][] = ['administrador', 'mesero', 'cajero', 'cocinero', 'barman'];
const permissionRows = [
  ['Mesas y pedidos', 'mesero, cajero, administrador'],
  ['Cocina', 'cocinero, administrador'],
  ['Bar', 'barman, administrador'],
  ['Caja y pagos', 'cajero, mesero, administrador'],
  ['Inventario', 'administrador'],
  ['Reportes', 'cajero, administrador'],
  ['Administración', 'administrador'],
];

function AdminPageContent() {
  const currentUser = useAuthStore((state) => state.user);
  const updateCurrentUser = useAuthStore((state) => state.updateCurrentUser);
  const [tab, setTab] = useState<Tab>('menu');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [editUserForm, setEditUserForm] = useState({ nombre: '', rol: 'mesero' as UserInfo['rol'], activo: true, password: '' });
  const [newUser, setNewUser] = useState({ nombre: '', usuario: '', password: '', rol: 'mesero' as UserInfo['rol'] });
  const [restaurant, setRestaurant] = useState({ nombre: 'Restaurante La Palma Sola', telefono: '', direccion: '', horario: '10:00 - 22:00' });

  const loadUsers = async () => {
    try { setUsers(await api.getAdminUsers()); } catch (err) { setError(err instanceof Error ? err.message : 'Error al cargar usuarios'); }
  };

  const loadHealth = async () => {
    try { setHealth(await api.getAdminHealth()); } catch (err) { setError(err instanceof Error ? err.message : 'Error al consultar el sistema'); }
  };

  useEffect(() => {
    void loadUsers();
    void loadHealth();
    const stored = localStorage.getItem('restaurant-settings');
    if (stored) setRestaurant(JSON.parse(stored));
  }, []);

  const run = async (action: () => Promise<void>, success: string) => {
    setError(''); setMessage('');
    try { await action(); setMessage(success); } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar la operación'); }
  };

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault();
    await run(async () => {
      await api.registerUser(newUser);
      setNewUser({ nombre: '', usuario: '', password: '', rol: 'mesero' });
      await loadUsers();
    }, 'Usuario creado correctamente.');
  };

  const startEditingUser = (user: AdminUser) => {
    setEditingUser(user);
    setEditUserForm({ nombre: user.nombre, rol: user.rol, activo: Boolean(user.activo), password: '' });
  };

  const saveEditedUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingUser) return;

    await run(async () => {
      await api.updateAdminUser(editingUser.id, {
        ...editUserForm,
        password: editUserForm.password || undefined,
      });
      if (currentUser?.id === editingUser.id) {
        updateCurrentUser({ ...currentUser, nombre: editUserForm.nombre.trim(), rol: editUserForm.rol });
      }
      setEditingUser(null);
      await loadUsers();
    }, 'Usuario actualizado correctamente.');
  };

  const handleDeleteUser = async (userToDelete: AdminUser) => {
    if (currentUser?.id === userToDelete.id) {
      setError('No puedes eliminar tu propia cuenta de administrador.');
      return;
    }

    if (!confirm(`¿Estás seguro de que deseas eliminar permanentemente la cuenta de "${userToDelete.nombre}" (@${userToDelete.usuario})?`)) {
      return;
    }

    await run(async () => {
      const res = await api.deleteAdminUser(userToDelete.id);
      if (editingUser?.id === userToDelete.id) {
        setEditingUser(null);
      }
      await loadUsers();
      if (res?.message) {
        setMessage(res.message);
      }
    }, 'Usuario eliminado correctamente.');
  };

  const filteredUsers = users.filter((user) =>
    `${user.nombre} ${user.usuario} ${user.rol}`.toLocaleLowerCase().includes(userSearch.trim().toLocaleLowerCase())
  );

  const saveSettings = (event: React.FormEvent) => {
    event.preventDefault();
    localStorage.setItem('restaurant-settings', JSON.stringify(restaurant));
    setMessage('Configuración guardada en este navegador.');
  };

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-white overflow-hidden">
      <Navbar />
      <main className="flex-1 px-4 pt-3 pb-8 sm:px-6 sm:pb-10 lg:px-8 lg:pb-12 overflow-hidden">
        <div className="mx-auto max-w-7xl h-full flex flex-col">
          <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between shrink-0">
            <div>
              <p className="text-[10px] uppercase font-bold tracking-[0.16em] text-emerald-400">Centro de control</p>
              <h1 className="text-base sm:text-lg font-black leading-tight">Administración del Restaurante</h1>
              <p className="text-xs text-slate-400">Gestión de platillos, bebidas, ingredientes, guarniciones, usuarios y sistema.</p>
            </div>
          </header>

          {(message || error) && (
            <div className={`rounded-xl border px-3 py-2 text-xs shrink-0 ${error ? 'border-rose-800 bg-rose-950/40 text-rose-300' : 'border-emerald-800 bg-emerald-950/40 text-emerald-300'}`}>
              {error || message}
            </div>
          )}

          <nav className="sticky top-0 z-10 flex gap-1 border-b border-slate-800 pb-1 bg-slate-950/95 backdrop-blur-sm shrink-0">
            {([
              ['menu', 'Platillos y Bebidas', 'solar:chef-hat-bold'],
              ['usuarios', 'Personal y Cuentas', 'solar:users-group-rounded-bold'],
              ['permisos', 'Roles y permisos', 'solar:shield-keyhole-bold'],
              ['sistema', 'Monitoreo', 'solar:server-square-bold'],
              ['restaurante', 'Datos Restaurante', 'solar:shop-2-bold'],
            ] as const).map(([value, label, icon]) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={`flex flex-1 items-center justify-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-black transition cursor-pointer ${
                  tab === value
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-950/20 rounded-t-lg'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <Icon icon={icon} className="text-base" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </nav>

          {/* TAB 1: PLATILLOS Y BEBIDAS */}
          {tab === 'menu' && (
            <section className="flex-1 overflow-hidden pt-2">
              <MenuAdminTab />
            </section>
          )}

          {/* TAB 2: USUARIOS */}
          {tab === 'usuarios' && (
            <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1fr_360px]">
              <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
                <div className="flex flex-col gap-2 border-b border-slate-800 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1 sm:flex-none">
                    <h2 className="text-base font-bold">Personal registrado</h2>
                    <p className="text-xs text-slate-400">{users.length} cuentas · busca por nombre, usuario o rol</p>
                  </div>
                  <label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-400 w-full sm:w-64 mt-2 sm:mt-0">
                    <Icon icon="solar:magnifer-linear" />
                    <input
                      aria-label="Buscar personal"
                      value={userSearch}
                      onChange={(event) => setUserSearch(event.target.value)}
                      placeholder="Buscar personal"
                      className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-500"
                    />
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-950 text-[10px] uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Persona</th>
                        <th className="px-4 py-3">Rol</th>
                        <th className="px-4 py-3">Estado</th>
                        <th className="px-4 py-3 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user) => (
                        <tr key={user.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="px-4 py-3">
                            <strong>{user.nombre}</strong>
                            <span className="block text-xs text-slate-500">@{user.usuario}</span>
                          </td>
                          <td className="px-4 py-3 capitalize text-slate-300">{user.rol}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${user.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>
                              {user.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => startEditingUser(user)}
                                aria-label={`Editar ${user.nombre}`}
                                title="Editar usuario"
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/60 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 hover:bg-slate-800 transition cursor-pointer"
                              >
                                <Icon icon="solar:pen-bold" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDeleteUser(user)}
                                aria-label={`Eliminar ${user.nombre}`}
                                title={currentUser?.id === user.id ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'}
                                disabled={currentUser?.id === user.id}
                                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                                  currentUser?.id === user.id
                                    ? 'opacity-30 border-slate-800 text-slate-600 cursor-not-allowed'
                                    : 'border-rose-900/60 bg-rose-950/30 text-rose-400 hover:bg-rose-900/50 hover:text-rose-200 hover:border-rose-700'
                                }`}
                              >
                                <Icon icon="solar:trash-bin-trash-bold" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">
                            No hay usuarios que coincidan con la búsqueda.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <form onSubmit={createUser} className="grid content-start grid-cols-1 gap-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:grid-cols-2">
                <h2 className="col-span-full text-base font-bold">Crear usuario</h2>
                {[['nombre', 'Nombre completo'], ['usuario', 'Usuario'], ['password', 'Contraseña']].map(([field, label]) => (
                  <label key={field} className="block min-w-0 text-xs text-slate-400">
                    {label}
                    <input
                      required
                      type={field === 'password' ? 'password' : 'text'}
                      value={newUser[field as keyof typeof newUser]}
                      onChange={(event) => setNewUser({ ...newUser, [field]: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                    />
                  </label>
                ))}
                <label className="block min-w-0 text-xs text-slate-400">
                  Rol
                  <select
                    value={newUser.rol}
                    onChange={(event) => setNewUser({ ...newUser, rol: event.target.value as UserInfo['rol'] })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500"
                  >
                    {roles.map((role) => <option key={role}>{role}</option>)}
                  </select>
                </label>
                <button className="col-span-full w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold hover:bg-emerald-500 transition cursor-pointer shadow-lg shadow-emerald-950/40">
                  Crear cuenta
                </button>
              </form>
            </section>
          )}

          {editingUser && (
            <ModalPortal>
              <div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
                onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingUser(null); }}
              >
              <form onSubmit={saveEditedUser} className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl text-white" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
                <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Cuenta @{editingUser.usuario}</p>
                    <h2 id="edit-user-title" className="mt-1 text-lg sm:text-xl font-black">Editar usuario</h2>
                  </div>
                  <button type="button" onClick={() => setEditingUser(null)} aria-label="Cerrar" className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition">
                    <Icon icon="solar:close-circle-bold" className="text-xl" />
                  </button>
                </div>
                {error && <div role="alert" className="rounded-xl border border-rose-800 bg-rose-950/50 px-3 py-2 text-xs text-rose-300 font-semibold">{error}</div>}
                <label className="block text-xs font-semibold text-slate-300">
                  Nombre completo
                  <input required minLength={2} maxLength={100} value={editUserForm.nombre} onChange={(event) => setEditUserForm({ ...editUserForm, nombre: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-emerald-500" />
                </label>
                <label className="block text-xs font-semibold text-slate-300">
                  Rol
                  <select value={editUserForm.rol} onChange={(event) => setEditUserForm({ ...editUserForm, rol: event.target.value as UserInfo['rol'] })} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none focus:border-emerald-500">
                    {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-300">
                  Nueva contraseña <span className="text-slate-500">(opcional)</span>
                  <input type="password" minLength={8} maxLength={128} autoComplete="new-password" value={editUserForm.password} onChange={(event) => setEditUserForm({ ...editUserForm, password: event.target.value })} placeholder="Dejar vacía para no cambiarla" className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs sm:text-sm placeholder:text-slate-500 outline-none focus:border-emerald-500" />
                  <span className="mt-1 block text-[11px] text-slate-500">Debe tener al menos 8 caracteres.</span>
                </label>
                <label className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2.5 text-xs font-semibold text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={editUserForm.activo} onChange={(event) => setEditUserForm({ ...editUserForm, activo: event.target.checked })} className="h-4 w-4 rounded accent-emerald-500 cursor-pointer" />
                  <span>Cuenta activa para inicio de sesión</span>
                </label>
                <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-4">
                  {currentUser?.id !== editingUser.id ? (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(editingUser)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-900/60 bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-900/50 hover:text-rose-200 transition cursor-pointer"
                    >
                      <Icon icon="solar:trash-bin-trash-bold" />
                      <span>Eliminar</span>
                    </button>
                  ) : <div />}
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setEditingUser(null)} className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition cursor-pointer">
                      Cancelar
                    </button>
                    <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition cursor-pointer shadow-md shadow-emerald-950/50">
                      Guardar cambios
                    </button>
                  </div>
                </div>
              </form>
            </div>
            </ModalPortal>
          )}

          {/* TAB 3: PERMISOS */}
          {tab === 'permisos' && (
            <section className="max-w-4xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
              <div className="border-b border-slate-800 px-4 py-3">
                <h2 className="text-base font-bold">Matriz de permisos</h2>
                <p className="text-xs text-slate-400">Los permisos se aplican en las rutas protegidas del servidor.</p>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950/60 text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2">Módulo</th>
                    <th className="px-4 py-2">Roles autorizados</th>
                  </tr>
                </thead>
                <tbody>
                  {permissionRows.map(([module, allowed]) => (
                    <tr key={module} className="border-t border-slate-800">
                      <td className="px-4 py-2 font-semibold">{module}</td>
                      <td className="px-4 py-2 text-slate-400">{allowed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* TAB 4: SISTEMA */}
          {tab === 'sistema' && (
            <section className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {[
                ['API', health?.status || 'Consultando...', 'solar:server-square-bold'],
                ['Base de datos', health?.database || 'Consultando...', 'solar:database-bold'],
                ['WebSocket', health?.websocket || 'Consultando...', 'solar:bolt-bold'],
                ['Entorno', health?.environment || 'Consultando...', 'solar:code-bold'],
              ].map(([label, value, icon]) => (
                <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <Icon icon={icon} className="mb-2 text-xl text-emerald-400" />
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-bold capitalize">{value}</p>
                </div>
              ))}
            </section>
          )}

          {/* TAB 5: RESTAURANTE */}
          {tab === 'restaurante' && (
            <form onSubmit={saveSettings} className="grid max-w-3xl content-start grid-cols-1 gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h2 className="text-base font-bold">Configuración del restaurante</h2>
                <p className="text-xs text-slate-400">Estos datos se guardan localmente en este navegador.</p>
              </div>
              {[
                ['nombre', 'Nombre comercial'],
                ['telefono', 'Teléfono'],
                ['direccion', 'Dirección'],
                ['horario', 'Horario de atención'],
              ].map(([field, label]) => (
                <label key={field} className="block min-w-0 text-xs text-slate-400">
                  {label}
                  <input
                    value={restaurant[field as keyof typeof restaurant]}
                    onChange={(event) => setRestaurant({ ...restaurant, [field]: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </label>
              ))}
              <button className="sm:col-span-2 justify-self-start rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold hover:bg-emerald-500 transition cursor-pointer">
                Guardar configuración
              </button>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}


export default function AdminPage() {
  return (
    <ProtectedRoute allowedRoles={['administrador']}>
      <AdminPageContent />
    </ProtectedRoute>
  );
}
