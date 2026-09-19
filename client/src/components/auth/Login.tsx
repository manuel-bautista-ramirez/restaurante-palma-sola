import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { Icon } from '@iconify/react';

interface QuickUser {
  nombre: string;
  usuario: string;
  rol: string;
  badgeColor: string;
  icon: string;
}

const TEST_USERS: QuickUser[] = [
  { nombre: 'Admin', usuario: 'admin', rol: 'Administrador', badgeColor: 'bg-purple-950/40 text-purple-300 border-purple-800/60 hover:bg-purple-900/60', icon: 'solar:shield-keyhole-bold' },
  { nombre: 'Carlos', usuario: 'mesero1', rol: 'Mesero', badgeColor: 'bg-blue-950/40 text-blue-300 border-blue-800/60 hover:bg-blue-900/60', icon: 'solar:dish-bold' },
  { nombre: 'Ana', usuario: 'cajero1', rol: 'Cajera', badgeColor: 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60 hover:bg-emerald-900/60', icon: 'solar:wallet-money-bold' },
  { nombre: 'Roberto', usuario: 'cocinero1', rol: 'Cocina', badgeColor: 'bg-amber-950/40 text-amber-300 border-amber-800/60 hover:bg-amber-900/60', icon: 'solar:chef-hat-bold' },
  { nombre: 'Diego', usuario: 'barman1', rol: 'Barman', badgeColor: 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60 hover:bg-cyan-900/60', icon: 'solar:cocktail-bold' },
];

export default function Login() {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const { setAuth, isAuthenticated, user } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.rol === 'cocinero') {
        navigate('/cocina', { replace: true });
      } else if (user.rol === 'barman') {
        navigate('/bar', { replace: true });
      } else if (user.rol === 'cajero') {
        navigate('/caja', { replace: true });
      } else {
        navigate('/mesas', { replace: true });
      }
    }
  }, [isAuthenticated, user, navigate]);

  const handleQuickSelect = (u: QuickUser) => {
    setUsuario(u.usuario);
    setPassword('palmasola123');
    setError('');
  };

  const executeLogin = async (userToLogin: string, passToLogin: string) => {
    setError('');
    setIsLoading(true);

    try {
      const response = await api.login({ usuario: userToLogin, password: passToLogin });
      setAuth(response.user, response.token);

      // Redirección inteligente según el rol operativo
      if (response.user.rol === 'cocinero') {
        navigate('/cocina');
      } else if (response.user.rol === 'barman') {
        navigate('/bar');
      } else if (response.user.rol === 'cajero') {
        navigate('/caja');
      } else {
        navigate('/mesas');
      }
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeLogin(usuario, password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-8 relative overflow-hidden">
      {/* Luces de fondo decorativas */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none"></div>

      <Card className="max-w-md w-full p-8 shadow-2xl rounded-3xl border border-slate-800 bg-slate-900/90 backdrop-blur-2xl relative z-10 text-white">
        {/* Cabecera de Marca */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-emerald-600 to-teal-400 mx-auto flex items-center justify-center shadow-xl shadow-emerald-500/30 mb-3">
            <Icon icon="solar:palm-tree-bold" className="w-9 h-9 text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white font-display">
            Restaurante La Palma Sola
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            Terminal Inteligente POS & KDS Realtime
          </p>
        </div>

        {/* Sección de Autocompletado Rápido con Iconify para Pruebas en Desarrollo */}
        <div className="mb-6 p-4 bg-slate-950/60 border border-slate-800 rounded-2xl">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Icon icon="solar:bolt-bold" className="w-3.5 h-3.5 text-emerald-400" />
              Acceso Rápido (Modo Dev)
            </span>
            <span className="text-[10px] text-slate-500 font-medium">Autocompletar con 1 clic</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {TEST_USERS.map((u) => {
              const isSelected = usuario === u.usuario;
              return (
                <button
                  key={u.usuario}
                  type="button"
                  onClick={() => handleQuickSelect(u)}
                  className={`flex items-center gap-2 p-2 rounded-xl text-left border text-xs font-bold transition-all duration-150 ${u.badgeColor} ${
                    isSelected ? 'ring-2 ring-emerald-400 shadow-md shadow-emerald-500/20' : ''
                  }`}
                  title={`Seleccionar ${u.nombre} (${u.rol})`}
                >
                  <Icon icon={u.icon} className="w-4 h-4 shrink-0" />
                  <div className="truncate">
                    <p className="leading-tight truncate font-extrabold">{u.nombre}</p>
                    <p className="text-[9px] opacity-70 leading-tight font-medium">{u.rol}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-rose-950/60 border border-rose-800 text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-2">
            <Icon icon="solar:danger-triangle-bold" className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
              Usuario
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Icon icon="solar:user-bold" className="w-4 h-4" />
              </div>
              <input
                id="usuario"
                type="text"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="admin, mesero1, cocinero1..."
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
              Contraseña
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Icon icon="solar:lock-password-bold" className="w-4 h-4" />
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full pl-10 pr-4 py-2.5 bg-slate-950/70 border border-slate-800 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 font-medium transition"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              isLoading={isLoading}
              className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl shadow-lg shadow-emerald-600/30 text-sm transition-all duration-200 cursor-pointer flex items-center justify-center gap-2"
            >
              <Icon icon="solar:login-2-bold" className="w-4 h-4" />
              Iniciar Sesión
            </Button>
          </div>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
            <Icon icon="solar:key-bold" className="w-3.5 h-3.5 text-emerald-400" />
            Contraseña para testing: <code className="text-emerald-300 font-bold bg-slate-950 px-2 py-0.5 rounded-lg border border-slate-800">palmasola123</code>
          </p>
        </div>
      </Card>
    </div>
  );
}