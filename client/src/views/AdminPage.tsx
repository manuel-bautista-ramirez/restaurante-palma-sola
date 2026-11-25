'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { api, isNetworkOrServerError, type AdminUser, type UserInfo } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { socketService } from '@/services/socket';
import MenuAdminTab from '@/components/admin/MenuAdminTab';
import MesasAdminTab from '@/components/admin/MesasAdminTab';
import ModalPortal from '@/components/ui/ModalPortal';
import SelectSearchCreate from '@/components/ui/SelectSearchCreate';
import BackupsAdminTab from '@/components/admin/BackupsAdminTab';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';
import { SOCKET_EVENTS, USER_ROLES } from '@/constants/domain';;
import { confirmDialog } from '@/stores/confirmStore';
import {
  FormValidator,
  required,
  minLength,
  maxLength,
  oneOf,
  nombrePersona,
  usuarioLogin,
  textoNegocio,
  telefonoOpcional,
} from '@/lib/validation';

const passwordNueva = [required(), minLength(8), maxLength(128)];
const passwordOpcional = [minLength(8), maxLength(128)];

type Tab = 'menu' | 'usuarios' | 'mesas' | 'permisos' | 'sistema' | 'respaldos' | 'restaurante';
type Health = Awaited<ReturnType<typeof api.getAdminHealth>>;

const roles: UserInfo['rol'][] = [USER_ROLES.ADMIN, USER_ROLES.WAITER, USER_ROLES.CASHIER, USER_ROLES.COOK, USER_ROLES.BARTENDER];
const rolesValidos = roles.map((r) => String(r));

const createUserValidator = new FormValidator<{ nombre: string; usuario: string; password: string; rol: string }>()
  .field('nombre', nombrePersona(100), 'string')
  .field('usuario', usuarioLogin(), 'string')
  .field('password', passwordNueva, 'string')
  .field('rol', [required(), oneOf(rolesValidos)], 'string');

const editUserValidator = new FormValidator<{ nombre: string; password: string; rol: string }>()
  .field('nombre', nombrePersona(100), 'string')
  .field('password', passwordOpcional, 'string')
  .field('rol', [required(), oneOf(rolesValidos)], 'string');

const restaurantValidator = new FormValidator<{ nombre: string; telefono: string; direccion: string; horario: string }>()
  .field('nombre', textoNegocio(100), 'string')
  .field('telefono', telefonoOpcional(), 'string')
  .field('direccion', [maxLength(200)], 'string')
  .field('horario', [maxLength(60)], 'string');
const permissionRows = [
  ['Mesas y pedidos', 'mesero, cajero, administrador'],
  ['Cocina', 'cocinero, administrador'],
  ['Bar', 'barman, administrador'],
  ['Caja y pagos', 'cajero, mesero, administrador'],
  ['Inventario', USER_ROLES.ADMIN],
  ['Reportes', 'cajero, administrador'],
  ['Administración', USER_ROLES.ADMIN],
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
  const [editUserForm, setEditUserForm] = useState({ nombre: '', rol: USER_ROLES.WAITER as UserInfo['rol'], activo: true, password: '' });
  const [newUser, setNewUser] = useState({ nombre: '', usuario: '', password: '', rol: USER_ROLES.WAITER as UserInfo['rol'] });
  const [creatingUser, setCreatingUser] = useState(false);
  const [restaurant, setRestaurant] = useState({ nombre: 'Restaurante La Palma Sola', telefono: '', direccion: '', horario: '10:00 - 22:00' });
  const [photoVersion, setPhotoVersion] = useState(0);
  const [fieldErrorsNewUser, setFieldErrorsNewUser] = useState<Record<string, string>>({});
  const [fieldErrorsEditUser, setFieldErrorsEditUser] = useState<Record<string, string>>({});
  const [fieldErrorsRestaurant, setFieldErrorsRestaurant] = useState<Record<string, string>>({});

  const loadUsers = async () => {
    try {
      setUsers(await api.getAdminUsers());
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        setError(err instanceof Error ? err.message : 'Error al cargar usuarios');
      }
    }
  };

  const loadHealth = async () => {
    try {
      setHealth(await api.getAdminHealth());
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        setError(err instanceof Error ? err.message : 'Error al consultar el sistema');
      }
    }
  };

  useEffect(() => {
    void loadUsers();
    void loadHealth();
    // Cargar configuración desde la base de datos
    const loadConfiguracion = async () => {
      try {
        const config = await api.getConfiguracion();
        setRestaurant({
          nombre: config.nombre_comercial,
          telefono: config.telefono || '',
          direccion: config.direccion || '',
          horario: config.horario_atencion
        });
      } catch (err) {
        console.error('Error al cargar configuración:', err);
      }
    };
    void loadConfiguracion();

    // Escuchar actualización de foto de perfil en tiempo real.
    // El evento ya no trae el blob: se recargan los usuarios y se fuerza
    // la recarga de las imágenes con un nuevo cache-buster.
    const handleFotoActualizada = (_data: { userId: number }) => {
      setPhotoVersion((v) => v + 1);
      void loadUsers();
    };

    socketService.on(SOCKET_EVENTS.USUARIO_FOTO_ACTUALIZADA, handleFotoActualizada);

    return () => {
      socketService.off(SOCKET_EVENTS.USUARIO_FOTO_ACTUALIZADA, handleFotoActualizada);
    };
  }, []);

  const run = async (action: () => Promise<void>, success: string) => {
    setError(''); setMessage('');
    try {
      await action();
      setMessage(success);
    } catch (err) {
      if (!isNetworkOrServerError(err)) {
        setError(err instanceof Error ? err.message : 'No se pudo completar la operación');
      }
    }
  };

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = createUserValidator.validate(newUser);
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrorsNewUser(result.errors);
      return;
    }
    setFieldErrorsNewUser({});
    await run(async () => {
      await api.registerUser({
        nombre: result.data.nombre!,
        usuario: result.data.usuario!,
        password: result.data.password!,
        rol: result.data.rol as UserInfo['rol'],
      });
      setNewUser({ nombre: '', usuario: '', password: '', rol: USER_ROLES.WAITER });
      await loadUsers();
    }, 'Usuario creado correctamente.');
  };

  const startEditingUser = (user: AdminUser) => {
    setEditingUser(user);
    setEditUserForm({ nombre: user.nombre, rol: user.rol, activo: Boolean(user.activo), password: '' });
    setFieldErrorsEditUser({});
  };

  const startCreatingUser = () => {
    setNewUser({ nombre: '', usuario: '', password: '', rol: USER_ROLES.WAITER });
    setFieldErrorsNewUser({});
    setCreatingUser(true);
  };

  // Validar campo de nuevo usuario en tiempo real
  const validateFieldNewUser = (fieldName: string, value: unknown) => {
    const tempForm = { ...newUser, [fieldName]: value };
    const result = createUserValidator.validate(tempForm);

    setFieldErrorsNewUser((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  // Validar campo de editar usuario en tiempo real
  const validateFieldEditUser = (fieldName: string, value: unknown) => {
    const tempForm = { ...editUserForm, [fieldName]: value };
    const result = editUserValidator.validate(tempForm);

    setFieldErrorsEditUser((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  // Validar campo de restaurante en tiempo real
  const validateFieldRestaurant = (fieldName: string, value: unknown) => {
    const tempForm = { ...restaurant, [fieldName]: value };
    const result = restaurantValidator.validate(tempForm);

    setFieldErrorsRestaurant((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  const saveEditedUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingUser) return;

    const result = editUserValidator.validate(editUserForm);
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrorsEditUser(result.errors);
      return;
    }
    setFieldErrorsEditUser({});
    await run(async () => {
      await api.updateAdminUser(editingUser.id, {
        nombre: result.data.nombre!,
        rol: result.data.rol as UserInfo['rol'],
        activo: editUserForm.activo,
        password: result.data.password || undefined,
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

    if (!(await confirmDialog(`¿Estás seguro de que deseas eliminar permanentemente la cuenta de "${userToDelete.nombre}" (@${userToDelete.usuario})?`))) {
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

  const usersPagination = usePagination<AdminUser>({
    data: filteredUsers,
    initialPageSize: 10,
    pageSizeOptions: [5, 10, 20, 50],
  });

  const saveSettings = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = restaurantValidator.validate(restaurant);
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrorsRestaurant(result.errors);
      return;
    }
    setFieldErrorsRestaurant({});
    try {
      await api.updateConfiguracion({
        nombre_comercial: result.data.nombre!,
        telefono: result.data.telefono || '',
        direccion: result.data.direccion || '',
        horario_atencion: result.data.horario || ''
      });
      setMessage('Configuración guardada en la base de datos.');
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al guardar configuración');
      }
    }
  };

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-white overflow-hidden">
      <Navbar />
      <main className="flex-1 px-4 pt-3 pb-12 sm:px-6 sm:pb-14 lg:px-8 lg:pb-16 overflow-y-auto">
        <div className="mx-auto max-w-7xl flex flex-col">
          <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between shrink-0">
            <div>
              <p className="text-[10px] uppercase font-bold tracking-[0.16em] text-emerald-400">Centro de control</p>
              <h1 className="text-base sm:text-lg font-black leading-tight">Administración del Restaurante</h1>
              <p className="text-xs text-slate-400">Gestión de platillos, bebidas, ingredientes, guarniciones, usuarios y sistema.</p>
            </div>
          </header>

          {(message || (error && !isNetworkOrServerError(error))) && (
            <div className={`rounded-xl border px-3 py-2 text-xs shrink-0 ${error ? 'border-rose-800 bg-rose-950/40 text-rose-300' : 'border-emerald-800 bg-emerald-950/40 text-emerald-300'}`}>
              {error || message}
            </div>
          )}

          <nav className="sticky top-0 z-10 flex gap-1 border-b border-slate-800 pb-1 bg-slate-950/95 backdrop-blur-sm shrink-0">
            {([
              ['menu', 'Platillos y Bebidas', 'solar:chef-hat-bold'],
              ['mesas', 'Mesas', 'solar:server-square-bold'],
              ['usuarios', 'Personal y Cuentas', 'solar:users-group-rounded-bold'],
              ['permisos', 'Roles y permisos', 'solar:shield-keyhole-bold'],
              ['sistema', 'Monitoreo', 'solar:chart-bold'],
              ['respaldos', 'Respaldos', 'solar:database-bold'],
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
            <section className="flex-1 flex flex-col min-h-0 pt-2">
              <MenuAdminTab />
            </section>
          )}

          {/* TAB 2: MESAS */}
          {tab === 'mesas' && (
            <section className="flex-1 flex flex-col min-h-0 pt-2">
              <MesasAdminTab />
            </section>
          )}

          {/* TAB 3: USUARIOS */}
          {tab === 'usuarios' && (
            <section className="flex flex-col flex-1 min-h-0 pt-2 space-y-1.5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 shrink-0">
                <div className="flex flex-col gap-2 border-b border-slate-800 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1 sm:flex-none flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                      <Icon icon="solar:users-group-rounded-bold" className="text-sm" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold">Personal registrado</h2>
                      <p className="text-xs text-slate-400">{users.length} cuentas · busca por nombre, usuario o rol</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                    <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-sm text-slate-400 flex-1 sm:w-64 transition-colors">
                      {!userSearch && (
                        <Icon icon="solar:magnifer-linear" width={14} height={14} className="text-slate-500 shrink-0" />
                      )}
                      <input
                        aria-label="Buscar personal"
                        value={userSearch}
                        onChange={(event) => setUserSearch(event.target.value)}
                        placeholder="Buscar personal..."
                        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-500 text-xs"
                      />
                      {userSearch && (
                        <button
                          type="button"
                          onClick={() => setUserSearch('')}
                          className="text-slate-400 hover:text-white shrink-0 cursor-pointer"
                          title="Limpiar búsqueda"
                        >
                          <Icon icon="solar:close-circle-bold" width={14} height={14} className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </label>
                    <button
                      onClick={startCreatingUser}
                      className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                    >
                      <Icon icon="solar:user-plus-bold" className="text-[9px]" />
                      <span>Crear</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Tabla para desktop */}
              <div className="hidden lg:block overflow-auto flex-1 rounded-xl border border-slate-800 bg-slate-900/90">
                <table className="w-full min-w-150 text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
                      <tr>
                        <th className="px-2 py-1.5">Persona</th>
                        <th className="px-2 py-1.5">Rol</th>
                        <th className="px-2 py-1.5">Estado</th>
                        <th className="px-2 py-1.5 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersPagination.paginatedData.map((user) => (
                        <tr key={user.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="px-2 py-1.5">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0 overflow-hidden">
                                {user.tiene_foto ? (
                                  <img src={`${api.userPhotoUrl(user.id)}?v=${photoVersion}`} alt={user.nombre} className="w-full h-full object-cover" />
                                ) : (
                                  <Icon icon="solar:user-bold" className="text-slate-300 text-sm" />
                                )}
                              </div>
                              <div>
                                <strong className="text-[11px]">{user.nombre}</strong>
                                <span className="block text-[9px] text-slate-500">@{user.usuario}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-2 py-1.5 capitalize text-slate-300 text-[11px]">{user.rol}</td>
                          <td className="px-2 py-1.5">
                            <span className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold ${user.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>
                              {user.activo ? 'Activo' : 'Inactivo'}
                            </span>
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                onClick={() => startEditingUser(user)}
                                aria-label={`Editar ${user.nombre}`}
                                title="Editar usuario"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                              >
                                <Icon icon="solar:pen-bold" className="text-[10px]" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDeleteUser(user)}
                                aria-label={`Eliminar ${user.nombre}`}
                                title={currentUser?.id === user.id ? 'No puedes eliminar tu propia cuenta' : 'Eliminar usuario'}
                                disabled={currentUser?.id === user.id}
                                className={`inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer ${
                                  currentUser?.id === user.id ? 'opacity-30 cursor-not-allowed' : ''
                                }`}
                              >
                                <Icon icon="solar:trash-bin-trash-bold" className="text-[9px]" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {filteredUsers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-2 py-8 text-center text-xs text-slate-500">
                            No hay usuarios que coincidan con la búsqueda.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
              </div>

              {/* Cards para móvil y tablet */}
              <div className="lg:hidden flex-1 min-h-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 flex flex-col">
                <div className="overflow-auto flex-1 pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                  {usersPagination.paginatedData.map((user) => (
                    <div
                      key={user.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/80 p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0 overflow-hidden">
                            {user.tiene_foto ? (
                              <img src={`${api.userPhotoUrl(user.id)}?v=${photoVersion}`} alt={user.nombre} className="w-full h-full object-cover" />
                            ) : (
                              <Icon icon="solar:user-bold" className="text-slate-300 text-sm" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-xs font-bold text-white truncate">{user.nombre}</h3>
                            <p className="text-[10px] text-slate-500 truncate">@{user.usuario}</p>
                          </div>
                        </div>
                        <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold shrink-0 ${user.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>
                          {user.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Icon icon="solar:shield-check-bold" className="text-emerald-400 text-xs" />
                          <span className="capitalize">{user.rol}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => startEditingUser(user)}
                            className="flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                          >
                            <Icon icon="solar:pen-bold" className="text-[9px]" />
                            <span>Editar</span>
                          </button>
                          <button
                            onClick={() => handleDeleteUser(user)}
                            disabled={currentUser?.id === user.id}
                            className={`flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer ${
                              currentUser?.id === user.id ? 'opacity-30 cursor-not-allowed' : ''
                            }`}
                          >
                            <Icon icon="solar:trash-bin-trash-bold" className="text-[9px]" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {filteredUsers.length === 0 && (
                    <div className="col-span-full rounded-xl border border-dashed border-slate-800 p-8 text-center text-slate-400">
                      <Icon icon="solar:users-group-rounded-bold" className="text-3xl mx-auto mb-2 text-slate-600" />
                      <p className="text-sm font-bold text-slate-300">No hay usuarios</p>
                      <p className="text-xs text-slate-500">No se encontraron usuarios que coincidan con la búsqueda.</p>
                    </div>
                  )}
                </div>
                </div>
              </div>

              <PaginationControls pagination={usersPagination} itemLabel="usuarios" />
            </section>
          )}

          {/* Modal Crear Usuario */}
          {creatingUser && (
            <ModalPortal>
              <div
                className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
                onMouseDown={(event) => { if (event.target === event.currentTarget) setCreatingUser(false); }}
              >
                <form onSubmit={createUser} className="w-full max-w-lg space-y-4 rounded-3xl border border-slate-700 bg-slate-900 p-5 sm:p-6 shadow-2xl text-white" role="dialog" aria-modal="true" aria-labelledby="create-user-title">
                  <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Nuevo Usuario</p>
                      <h2 id="create-user-title" className="mt-1 text-lg sm:text-xl font-black">Crear cuenta</h2>
                    </div>
                    <button type="button" onClick={() => setCreatingUser(false)} aria-label="Cerrar" className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition">
                      <Icon icon="solar:close-circle-bold" className="text-xl" />
                    </button>
                  </div>
                  {error && <div role="alert" className="rounded-xl border border-rose-800 bg-rose-950/50 px-3 py-2 text-xs text-rose-300 font-semibold">{error}</div>}
                  {[
                    { field: 'nombre', label: 'Nombre completo', required: true },
                    { field: 'usuario', label: 'Usuario', required: true },
                    { field: 'password', label: 'Contraseña', required: true, type: 'password' }
                  ].map(({ field, label, required, type = 'text' }) => (
                    <label key={field} className="block text-xs font-semibold text-slate-300">
                      {label}
                      <input
                        type={type}
                        minLength={field === 'password' ? 8 : 2}
                        maxLength={100}
                        value={newUser[field as keyof typeof newUser]}
                        onChange={(event) => {
                          setNewUser({ ...newUser, [field]: event.target.value });
                          validateFieldNewUser(field, event.target.value);
                        }}
                        className={`mt-1 w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none transition-colors ${
                          fieldErrorsNewUser[field]
                            ? 'border-rose-500'
                            : newUser[field as keyof typeof newUser]?.trim()
                            ? 'border-blue-500'
                            : 'border-slate-700'
                        }`}
                      />
                      {fieldErrorsNewUser[field] && (
                        <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsNewUser[field]}</p>
                      )}
                    </label>
                  ))}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Rol de usuario
                    </label>
                    <SelectSearchCreate
                      size="sm"
                      multiple={false}
                      allowCreate={false}
                      themeColor="emerald"
                      value={newUser.rol}
                      onChange={(val) => setNewUser({ ...newUser, rol: val as UserInfo['rol'] })}
                      options={roles.map((r) => ({
                        value: r,
                        label: r.charAt(0).toUpperCase() + r.slice(1),
                        icon: 'solar:user-bold',
                      }))}
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
                    <button type="button" onClick={() => setCreatingUser(false)} className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer">
                      Cancelar
                    </button>
                    <button type="submit" className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer">
                      Crear cuenta
                    </button>
                  </div>
                </form>
              </div>
            </ModalPortal>
          )}

          {editingUser && (
            <ModalPortal>
              <div
                className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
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
                  <input
                    minLength={2}
                    maxLength={100}
                    value={editUserForm.nombre}
                    onChange={(event) => {
                      setEditUserForm({ ...editUserForm, nombre: event.target.value });
                      validateFieldEditUser('nombre', event.target.value);
                    }}
                    className={`mt-1 w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none transition-colors ${
                      fieldErrorsEditUser.nombre
                        ? 'border-rose-500'
                        : editUserForm.nombre.trim()
                        ? 'border-blue-500'
                        : 'border-slate-700'
                    }`}
                  />
                  {fieldErrorsEditUser.nombre && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsEditUser.nombre}</p>
                  )}
                </label>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Rol de usuario
                  </label>
                  <SelectSearchCreate
                    size="sm"
                    multiple={false}
                    allowCreate={false}
                    themeColor="emerald"
                    value={editUserForm.rol}
                    onChange={(val) => setEditUserForm({ ...editUserForm, rol: val as UserInfo['rol'] })}
                    options={roles.map((r) => ({
                      value: r,
                      label: r.charAt(0).toUpperCase() + r.slice(1),
                      icon: 'solar:user-bold',
                    }))}
                  />
                </div>
                <label className="block text-xs font-semibold text-slate-300">
                  Nueva contraseña <span className="text-slate-500">(opcional)</span>
                  <input
                    type="password"
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    value={editUserForm.password}
                    onChange={(event) => {
                      setEditUserForm({ ...editUserForm, password: event.target.value });
                      if (event.target.value) {
                        validateFieldEditUser('password', event.target.value);
                      } else {
                        setFieldErrorsEditUser((prev) => {
                          const newErrors = { ...prev };
                          delete newErrors.password;
                          return newErrors;
                        });
                      }
                    }}
                    placeholder="Dejar vacía para no cambiarla"
                    className={`mt-1 w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm placeholder:text-slate-500 outline-none transition-colors ${
                      fieldErrorsEditUser.password
                        ? 'border-rose-500'
                        : editUserForm.password.trim()
                        ? 'border-blue-500'
                        : 'border-slate-700'
                    }`}
                  />
                  {fieldErrorsEditUser.password && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsEditUser.password}</p>
                  )}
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
                      className="inline-flex items-center gap-0.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
                    >
                      <Icon icon="solar:trash-bin-trash-bold" />
                      <span>Eliminar</span>
                    </button>
                  ) : <div />}
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setEditingUser(null)} className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer">
                      Cancelar
                    </button>
                    <button type="submit" className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer">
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
            <section className="flex-1 flex flex-col overflow-hidden pt-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 shrink-0">
                <div className="border-b border-slate-800 px-4 py-3 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                    <Icon icon="solar:shield-keyhole-bold" className="text-sm" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold">Matriz de permisos</h2>
                    <p className="text-xs text-slate-400">Los permisos se aplican en las rutas protegidas del servidor.</p>
                  </div>
                </div>
              </div>
              <div className="flex-1 overflow-auto rounded-xl border border-slate-800 bg-slate-900/90 mt-2">
                {/* Cards para móvil y tablet */}
                <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                  {permissionRows.map(([module, allowed]) => (
                    <div key={module} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <div className="flex items-start gap-2 mb-2">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                          <Icon icon="solar:shield-check-bold" className="text-emerald-400 text-sm" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-xs font-bold text-white">{module}</h3>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {allowed.split(', ').map((role) => (
                          <span key={role} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800/60 border border-slate-700 text-[10px] font-medium text-slate-300">
                            <span className="w-1 h-1 rounded-full bg-emerald-400" />
                            {role}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tabla para desktop */}
                <div className="hidden lg:block">
                  <table className="w-full min-w-125 text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Módulo</th>
                        <th className="px-3 py-2">Roles autorizados</th>
                      </tr>
                    </thead>
                    <tbody>
                      {permissionRows.map(([module, allowed]) => (
                        <tr key={module} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="px-3 py-2 font-semibold">{module}</td>
                          <td className="px-3 py-2 text-slate-400">{allowed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: SISTEMA */}
          {tab === 'sistema' && (
            <section className="flex-1 flex flex-col overflow-hidden pt-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 shrink-0 mb-2">
                <div className="border-b border-slate-800 px-4 py-3 flex items-center gap-2">
                  <div className="w-6 h-6 rounded-md bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                    <Icon icon="solar:chart-bold" className="text-sm" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold">Monitoreo del sistema</h2>
                    <p className="text-xs text-slate-400">Estado de los componentes del servidor.</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/90">
                <div className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 p-4">
                  {[
                    ['API', health?.status || 'Consultando...', 'solar:server-square-bold'],
                    ['Base de datos', health?.database || 'Consultando...', 'solar:database-bold'],
                    ['WebSocket', health?.websocket || 'Consultando...', 'solar:bolt-bold'],
                    ['Entorno', health?.environment || 'Consultando...', 'solar:code-bold'],
                  ].map(([label, value, icon]) => (
                    <div key={label} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                      <Icon icon={icon} className="mb-2 text-xl text-emerald-400" />
                      <p className="text-[10px] text-slate-500">{label}</p>
                      <p className="mt-1.5 text-xs font-bold capitalize">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* TAB: RESPALDOS */}
          {tab === 'respaldos' && <BackupsAdminTab />}

          {/* TAB 5: RESTAURANTE */}
          {tab === 'restaurante' && (
            <section className="flex-1 flex items-center justify-center pt-2">
              <div className="w-full max-w-4xl">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 shrink-0 mb-2">
                  <div className="border-b border-slate-800 px-4 py-3 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-md bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shrink-0">
                      <Icon icon="solar:shop-2-bold" className="text-sm" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold">Configuración del restaurante</h2>
                      <p className="text-xs text-slate-400">Estos datos se aplican a los tickets impresos.</p>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Formulario de configuración */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/90">
                    <form onSubmit={saveSettings} className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                      {[
                        ['nombre', 'Nombre comercial'],
                        ['telefono', 'Teléfono'],
                        ['direccion', 'Dirección'],
                        ['horario', 'Horario de atención'],
                      ].map(([field, label]) => (
                        <label key={field} className="block min-w-0 text-[10px] text-slate-400">
                          {label}
                          <input
                            value={restaurant[field as keyof typeof restaurant]}
                            onChange={(event) => {
                              setRestaurant({ ...restaurant, [field]: event.target.value });
                              validateFieldRestaurant(field, event.target.value);
                            }}
                            className={`mt-1 w-full rounded-lg border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                              fieldErrorsRestaurant[field]
                                ? 'border-rose-500'
                                : restaurant[field as keyof typeof restaurant]?.trim()
                                ? 'border-blue-500'
                                : 'border-slate-700'
                            }`}
                          />
                          {fieldErrorsRestaurant[field] && (
                            <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsRestaurant[field]}</p>
                          )}
                        </label>
                      ))}
                      <button className="sm:col-span-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-5 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer">
                        Guardar configuración
                      </button>
                    </form>
                  </div>

                  {/* Vista previa del ticket */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/90 p-4 flex items-center justify-center">
                    <div className="bg-white text-black font-mono text-xs leading-tight p-3 shadow-lg border-t-4 border-dashed border-gray-300" style={{ width: '280px' }}>
                      <div className="text-center font-bold text-sm mb-1">{restaurant.nombre || 'Restaurante La Palma Sola'}</div>
                      {restaurant.direccion && <div className="text-center text-xs mb-1">{restaurant.direccion}</div>}
                      {restaurant.telefono && <div className="text-center text-xs mb-1">Tel: {restaurant.telefono}</div>}
                      {restaurant.horario && <div className="text-center text-xs mb-2">Horario: {restaurant.horario}</div>}
                      <div className="border-t border-b border-black py-1 mb-2 text-center font-bold text-xs">VISTA PREVIA DEL TICKET</div>
                      <div className="text-center text-xs text-gray-600">Esta es una vista previa de cómo aparecerá la configuración en los tickets.</div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}


export default function AdminPage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
      <AdminPageContent />
    </ProtectedRoute>
  );
}
