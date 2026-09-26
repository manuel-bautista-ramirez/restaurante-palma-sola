 'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@iconify/react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { api, type AdminUser, type UserInfo } from '@/services/api';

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
	const [tab, setTab] = useState<Tab>('usuarios');
	const [users, setUsers] = useState<AdminUser[]>([]);
	const [health, setHealth] = useState<Health | null>(null);
	const [message, setMessage] = useState('');
	const [error, setError] = useState('');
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

	const saveSettings = (event: React.FormEvent) => {
		event.preventDefault();
		localStorage.setItem('restaurant-settings', JSON.stringify(restaurant));
		setMessage('Configuración guardada en este navegador.');
	};

	return (
		<div className="min-h-screen bg-slate-950 text-white flex flex-col">
			<Navbar />
			<main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
				<div className="max-w-7xl mx-auto space-y-5">
				<header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
					<div><p className="text-xs uppercase tracking-[0.2em] text-emerald-400 font-bold">Centro de control</p><h1 className="text-2xl font-black">Administración</h1><p className="text-sm text-slate-400">Usuarios, permisos, sistema y datos del restaurante.</p></div>
					<button onClick={() => { void loadUsers(); void loadHealth(); }} className="self-start rounded-lg border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-800"><Icon icon="solar:refresh-bold" className="inline mr-1" />Actualizar</button>
				</header>

				{(message || error) && <div className={`rounded-lg border px-4 py-3 text-sm ${error ? 'border-rose-800 bg-rose-950/40 text-rose-300' : 'border-emerald-800 bg-emerald-950/40 text-emerald-300'}`}>{error || message}</div>}

				<nav className="flex gap-1 overflow-x-auto border-b border-slate-800">
					{([['usuarios', 'Usuarios', 'solar:users-group-rounded-bold'], ['permisos', 'Roles y permisos', 'solar:shield-keyhole-bold'], ['sistema', 'Monitoreo', 'solar:server-square-bold'], ['restaurante', 'Restaurante', 'solar:shop-2-bold']] as const).map(([value, label, icon]) => <button key={value} onClick={() => setTab(value)} className={`flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-xs font-bold ${tab === value ? 'border-emerald-400 text-emerald-300' : 'border-transparent text-slate-400 hover:text-white'}`}><Icon icon={icon} />{label}</button>)}
				</nav>

				{tab === 'usuarios' && <section className="grid gap-5 lg:grid-cols-[1fr_360px]">
					<div className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden"><div className="border-b border-slate-800 px-4 py-4"><h2 className="font-bold">Personal registrado</h2><p className="text-xs text-slate-400">Activa o cambia el rol de cada cuenta.</p></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-950/60 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Persona</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Estado</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t border-slate-800"><td className="px-4 py-3"><strong>{user.nombre}</strong><span className="block text-xs text-slate-500">@{user.usuario}</span></td><td className="px-4 py-3"><select value={user.rol} onChange={(event) => { const rol = event.target.value as UserInfo['rol']; void run(async () => { await api.updateAdminUser(user.id, { rol, activo: Boolean(user.activo) }); await loadUsers(); }, 'Rol actualizado.'); }} className="rounded bg-slate-800 px-2 py-1 text-xs"><option value="administrador">Administrador</option><option value="mesero">Mesero</option><option value="cajero">Cajero</option><option value="cocinero">Cocinero</option><option value="barman">Barman</option></select></td><td className="px-4 py-3"><button onClick={() => void run(async () => { await api.updateAdminUser(user.id, { rol: user.rol, activo: !user.activo }); await loadUsers(); }, 'Estado actualizado.')} className={`rounded-full px-2 py-1 text-[10px] font-bold ${user.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>{user.activo ? 'Activo' : 'Inactivo'}</button></td></tr>)}</tbody></table></div></div>
					<form onSubmit={createUser} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3"><h2 className="font-bold">Crear usuario</h2>{[['nombre', 'Nombre completo'], ['usuario', 'Usuario'], ['password', 'Contraseña']].map(([field, label]) => <label key={field} className="block text-xs text-slate-400">{label}<input required type={field === 'password' ? 'password' : 'text'} value={newUser[field as keyof typeof newUser]} onChange={(event) => setNewUser({ ...newUser, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>)}<label className="block text-xs text-slate-400">Rol<select value={newUser.rol} onChange={(event) => setNewUser({ ...newUser, rol: event.target.value as UserInfo['rol'] })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">{roles.map((role) => <option key={role}>{role}</option>)}</select></label><button className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold hover:bg-emerald-500">Crear cuenta</button></form>
				</section>}

				{tab === 'permisos' && <section className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden"><div className="p-4"><h2 className="font-bold">Matriz de permisos</h2><p className="text-xs text-slate-400">Los permisos se aplican en las rutas protegidas del servidor.</p></div><table className="w-full text-left text-sm"><thead className="bg-slate-950/60 text-[10px] uppercase text-slate-500"><tr><th className="px-4 py-3">Módulo</th><th className="px-4 py-3">Roles autorizados</th></tr></thead><tbody>{permissionRows.map(([module, allowed]) => <tr key={module} className="border-t border-slate-800"><td className="px-4 py-3 font-semibold">{module}</td><td className="px-4 py-3 text-slate-400">{allowed}</td></tr>)}</tbody></table></section>}

				{tab === 'sistema' && <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[['API', health?.status || 'Consultando...', 'solar:server-square-bold'], ['Base de datos', health?.database || 'Consultando...', 'solar:database-bold'], ['WebSocket', health?.websocket || 'Consultando...', 'solar:bolt-bold'], ['Entorno', health?.environment || 'Consultando...', 'solar:code-bold']].map(([label, value, icon]) => <div key={label} className="rounded-xl border border-slate-800 bg-slate-900/70 p-5"><Icon icon={icon} className="mb-4 text-emerald-400 text-2xl" /><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-bold capitalize">{value}</p></div>)}</section>}

				{tab === 'restaurante' && <form onSubmit={saveSettings} className="max-w-2xl rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"><div><h2 className="font-bold">Configuración del restaurante</h2><p className="text-xs text-slate-400">Estos datos se guardan localmente en este navegador.</p></div>{[['nombre', 'Nombre comercial'], ['telefono', 'Teléfono'], ['direccion', 'Dirección'], ['horario', 'Horario de atención']].map(([field, label]) => <label key={field} className="block text-xs text-slate-400">{label}<input value={restaurant[field as keyof typeof restaurant]} onChange={(event) => setRestaurant({ ...restaurant, [field]: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" /></label>)}<button className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold hover:bg-emerald-500">Guardar configuración</button></form>}
				</div>
			</main>
			<Footer />
		</div>
	);
}

export default function AdminPage() {
	return <ProtectedRoute allowedRoles={['administrador']}><AdminPageContent /></ProtectedRoute>;
}
