 'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { api, type AdminUser, type UserInfo } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';

type Tab = 'usuarios' | 'permisos' | 'sistema' | 'restaurante';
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
	const [tab, setTab] = useState<Tab>('usuarios');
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

	const filteredUsers = users.filter((user) =>
		`${user.nombre} ${user.usuario} ${user.rol}`.toLocaleLowerCase().includes(userSearch.trim().toLocaleLowerCase())
	);

	const saveSettings = (event: React.FormEvent) => {
		event.preventDefault();
		localStorage.setItem('restaurant-settings', JSON.stringify(restaurant));
		setMessage('Configuración guardada en este navegador.');
	};

	return (
		<div className="flex min-h-screen flex-col bg-slate-950 text-white lg:h-dvh lg:min-h-0 lg:overflow-hidden">
			<Navbar />
			<main className="flex-1 px-4 pt-4 pb-36 sm:px-6 sm:pb-40 lg:min-h-0 lg:overflow-hidden lg:px-8 lg:pb-24">
				<div className="mx-auto max-w-7xl space-y-4 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:gap-3 lg:space-y-0">
				<header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between lg:shrink-0">
					<div><p className="text-[10px] uppercase font-bold tracking-[0.16em] text-emerald-400">Centro de control</p><h1 className="text-xl font-black leading-tight">Administración</h1><p className="text-xs text-slate-400">Usuarios, permisos, sistema y datos del restaurante.</p></div>
					<button onClick={() => { void loadUsers(); void loadHealth(); }} className="self-start rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800"><Icon icon="solar:refresh-bold" className="inline mr-1" />Actualizar</button>
				</header>

				{(message || error) && <div className={`rounded-lg border px-3 py-2 text-xs lg:shrink-0 ${error ? 'border-rose-800 bg-rose-950/40 text-rose-300' : 'border-emerald-800 bg-emerald-950/40 text-emerald-300'}`}>{error || message}</div>}

				<nav className="flex gap-1 overflow-x-auto border-b border-slate-800 lg:shrink-0">
					{([['usuarios', 'Usuarios', 'solar:users-group-rounded-bold'], ['permisos', 'Roles y permisos', 'solar:shield-keyhole-bold'], ['sistema', 'Monitoreo', 'solar:server-square-bold'], ['restaurante', 'Restaurante', 'solar:shop-2-bold']] as const).map(([value, label, icon]) => <button key={value} onClick={() => setTab(value)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-xs font-bold ${tab === value ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-white'}`}><Icon icon={icon} />{label}</button>)}
				</nav>

				{tab === 'usuarios' && <section className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-[1fr_360px] lg:grid-rows-[minmax(0,1fr)]">
					<div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 lg:flex lg:min-h-0 lg:flex-col">
						<div className="flex flex-col gap-2 border-b border-slate-800 px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:shrink-0">
							<div><h2 className="text-base font-bold">Personal registrado</h2><p className="text-xs text-slate-400">{users.length} cuentas · busca por nombre, usuario o rol</p></div>
							<label className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-400 sm:w-64">
								<Icon icon="solar:magnifer-linear" />
								<input aria-label="Buscar personal" value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Buscar personal" className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500" />
							</label>
						</div>
						<div className="max-h-[45vh] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1">
							<table className="w-full text-left text-sm">
								<thead className="sticky top-0 z-10 bg-slate-950 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Persona</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3 text-right">Acción</th></tr></thead>
								<tbody>
									{filteredUsers.map((user) => <tr key={user.id} className="border-t border-slate-800">
										<td className="px-4 py-3"><strong>{user.nombre}</strong><span className="block text-xs text-slate-500">@{user.usuario}</span></td>
										<td className="px-4 py-3 capitalize text-slate-300">{user.rol}</td>
										<td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${user.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>{user.activo ? 'Activo' : 'Inactivo'}</span></td>
										<td className="px-4 py-3 text-right"><button onClick={() => startEditingUser(user)} aria-label={`Editar ${user.nombre}`} title="Editar usuario" className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1.5 text-xs font-semibold text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"><Icon icon="solar:pen-bold" />Editar</button></td>
									</tr>)}
									{filteredUsers.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-sm text-slate-500">No hay usuarios que coincidan con la búsqueda.</td></tr>}
								</tbody>
							</table>
						</div>
					</div>
					<form onSubmit={createUser} className="grid content-start grid-cols-1 gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-3 lg:grid-cols-2">
						<h2 className="col-span-full text-base font-bold">Crear usuario</h2>
						{[['nombre', 'Nombre completo'], ['usuario', 'Usuario'], ['password', 'Contraseña']].map(([field, label]) => <label key={field} className="block min-w-0 text-xs text-slate-400">{label}<input required type={field === 'password' ? 'password' : 'text'} value={newUser[field as keyof typeof newUser]} onChange={(event) => setNewUser({ ...newUser, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-white" /></label>)}
						<label className="block min-w-0 text-xs text-slate-400">Rol<select value={newUser.rol} onChange={(event) => setNewUser({ ...newUser, rol: event.target.value as UserInfo['rol'] })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm text-white">{roles.map((role) => <option key={role}>{role}</option>)}</select></label>
						<button className="col-span-full w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold hover:bg-emerald-500">Crear cuenta</button>
					</form>
				</section>}

				{editingUser && <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingUser(null); }}>
					<form onSubmit={saveEditedUser} className="w-full max-w-lg space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="edit-user-title">
						<div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-wider text-emerald-400">Cuenta @{editingUser.usuario}</p><h2 id="edit-user-title" className="mt-1 text-xl font-bold">Editar usuario</h2></div><button type="button" onClick={() => setEditingUser(null)} aria-label="Cerrar" className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"><Icon icon="solar:close-circle-bold" className="text-xl" /></button></div>
						{error && <div role="alert" className="rounded-lg border border-rose-800 bg-rose-950/40 px-3 py-2 text-sm text-rose-300">{error}</div>}
						<label className="block text-sm text-slate-300">Nombre completo<input required minLength={2} maxLength={100} value={editUserForm.nombre} onChange={(event) => setEditUserForm({ ...editUserForm, nombre: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>
						<label className="block text-sm text-slate-300">Rol<select value={editUserForm.rol} onChange={(event) => setEditUserForm({ ...editUserForm, rol: event.target.value as UserInfo['rol'] })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select></label>
						<label className="block text-sm text-slate-300">Nueva contraseña <span className="text-slate-500">(opcional)</span><input type="password" minLength={8} maxLength={128} autoComplete="new-password" value={editUserForm.password} onChange={(event) => setEditUserForm({ ...editUserForm, password: event.target.value })} placeholder="Dejar vacía para no cambiarla" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500" /><span className="mt-1 block text-xs text-slate-500">Debe tener al menos 8 caracteres.</span></label>
						<label className="flex items-center gap-3 rounded-lg border border-slate-800 px-3 py-3 text-sm text-slate-300"><input type="checkbox" checked={editUserForm.activo} onChange={(event) => setEditUserForm({ ...editUserForm, activo: event.target.checked })} className="h-4 w-4 accent-emerald-500" />Cuenta activa</label>
						<div className="flex justify-end gap-2 border-t border-slate-800 pt-4"><button type="button" onClick={() => setEditingUser(null)} className="rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800">Cancelar</button><button type="submit" className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-500">Guardar cambios</button></div>
					</form>
				</div>}

				{tab === 'permisos' && <section className="max-w-4xl overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 lg:min-h-0 lg:flex-1"><div className="border-b border-slate-800 px-4 py-3"><h2 className="text-base font-bold">Matriz de permisos</h2><p className="text-xs text-slate-400">Los permisos se aplican en las rutas protegidas del servidor.</p></div><table className="w-full text-left text-sm"><thead className="bg-slate-950/60 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-2">Módulo</th><th className="px-4 py-2">Roles autorizados</th></tr></thead><tbody>{permissionRows.map(([module, allowed]) => <tr key={module} className="border-t border-slate-800"><td className="px-4 py-2 font-semibold">{module}</td><td className="px-4 py-2 text-slate-400">{allowed}</td></tr>)}</tbody></table></section>}

				{tab === 'sistema' && <section className="grid content-start gap-3 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-cols-4">{[['API', health?.status || 'Consultando...', 'solar:server-square-bold'], ['Base de datos', health?.database || 'Consultando...', 'solar:database-bold'], ['WebSocket', health?.websocket || 'Consultando...', 'solar:bolt-bold'], ['Entorno', health?.environment || 'Consultando...', 'solar:code-bold']].map(([label, value, icon]) => <div key={label} className="rounded-lg border border-slate-800 bg-slate-900/70 p-4"><Icon icon={icon} className="mb-2 text-xl text-emerald-400" /><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-sm font-bold capitalize">{value}</p></div>)}</section>}

				{tab === 'restaurante' && <form onSubmit={saveSettings} className="grid max-w-3xl content-start grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:grid-cols-2 lg:min-h-0 lg:flex-1 lg:content-start"><div className="sm:col-span-2"><h2 className="text-base font-bold">Configuración del restaurante</h2><p className="text-xs text-slate-400">Estos datos se guardan localmente en este navegador.</p></div>{[['nombre', 'Nombre comercial'], ['telefono', 'Teléfono'], ['direccion', 'Dirección'], ['horario', 'Horario de atención']].map(([field, label]) => <label key={field} className="block min-w-0 text-xs text-slate-400">{label}<input value={restaurant[field as keyof typeof restaurant]} onChange={(event) => setRestaurant({ ...restaurant, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white" /></label>)}<button className="sm:col-span-2 justify-self-start rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold hover:bg-emerald-500">Guardar configuración</button></form>}
				</div>
			</main>
			<Footer />
		</div>
	);
}

export default function AdminPage() {
	return <ProtectedRoute allowedRoles={['administrador']}><AdminPageContent /></ProtectedRoute>;
}
