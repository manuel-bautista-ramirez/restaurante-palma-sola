'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import { USER_ROLES } from '@/constants/domain';
import { FormValidator, usuarioLogin, passwordLogin } from '@/lib/validation';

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
  { nombre: 'Diego', usuario: 'barman1', rol: 'Barman', badgeColor: 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60 hover:bg-cyan-900/60', icon: 'solar:wineglass-triangle-bold' },
];

const loginValidator = new FormValidator<{ usuario: string; password: string }>()
  .field('usuario', usuarioLogin(), 'string')
  .field('password', passwordLogin(), 'string');

export default function Login() {
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [credencialesInvalidas, setCredencialesInvalidas] = useState(false);
  const [serverStatus, setServerStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const { setAuth, isAuthenticated, user } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.rol === USER_ROLES.COOK) {
        router.replace('/cocina');
      } else if (user.rol === USER_ROLES.BARTENDER) {
        router.replace('/bar');
      } else if (user.rol === USER_ROLES.CASHIER) {
        router.replace('/caja');
      } else {
        router.replace('/mesas');
      }
    }
  }, [isAuthenticated, user, router]);

  useEffect(() => {
    const checkServer = async () => {
      setServerStatus('checking');
      const isOnline = await api.checkServerHealth();
      setServerStatus(isOnline ? 'online' : 'offline');
    };
    checkServer();
    // Revisar cada 10 segundos
    const interval = setInterval(checkServer, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleQuickSelect = (u: QuickUser) => {
    setUsuario(u.usuario);
    setPassword('palmasola123');
    setError('');
    setSubmitted(false);
    setCredencialesInvalidas(false);
    setFieldErrors({});
  };

  // Validar un campo individual en tiempo real
  const validateField = (fieldName: string, value: string) => {
    const tempForm = fieldName === 'usuario' ? { usuario: value, password } : { usuario, password: value };
    const result = loginValidator.validate(tempForm);
    
    setFieldErrors((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  // Validación en vivo: errores por campo para pintar el borde
  const liveResult = loginValidator.validate({ usuario, password });
  const claseBordeCampo = (valor: string, fieldError?: string) => {
    if (credencialesInvalidas) return 'border-rose-500 focus:ring-rose-500';
    const tieneError = Boolean(fieldError) && (submitted || valor.trim() !== '');
    if (tieneError) return 'border-rose-500 focus:ring-rose-500';
    if (!fieldError && valor.trim() !== '') return 'border-blue-500';
    return 'border-slate-800 focus:ring-emerald-500';
  };

  const executeLogin = async (userToLogin: string, passToLogin: string) => {
    setError('');
    setCredencialesInvalidas(false);
    setIsLoading(true);

    try {
      const response = await api.login({ usuario: userToLogin, password: passToLogin });
      setAuth(response.user);

      // Redirección inteligente según el rol operativo
      if (response.user.rol === USER_ROLES.COOK) {
        router.replace('/cocina');
      } else if (response.user.rol === USER_ROLES.BARTENDER) {
        router.replace('/bar');
      } else if (response.user.rol === USER_ROLES.CASHIER) {
        router.replace('/caja');
      } else {
        router.replace('/mesas');
      }
    } catch (err: any) {
      setError(err.message || 'Error al iniciar sesión');
      setCredencialesInvalidas(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const result = loginValidator.validate({ usuario, password });
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrors(result.errors);
      return;
    }
    setFieldErrors({});
    await executeLogin(result.data.usuario!, result.data.password!);
  };

  return (
    <div className="h-screen flex items-center justify-center bg-slate-950 px-4 relative overflow-hidden">
      {/* Luces de fondo decorativas */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none"></div>

      <Card className="max-w-md w-full p-4 shadow-2xl rounded-2xl border border-slate-800 bg-slate-900/90 backdrop-blur-2xl relative z-10 text-white">
        {/* Cabecera de Marca */}
        <div className="text-center mb-4">
          <div className="w-12 h-12 rounded-2xl bg-linear-to-tr from-emerald-600 to-teal-400 mx-auto flex items-center justify-center shadow-xl shadow-emerald-500/30 mb-2">
            <Icon icon="solar:palm-tree-bold" className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-black tracking-tight bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display">
            Restaurante La Palma Sola 🌴
          </h1>
          <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
            Terminal Inteligente POS & KDS Realtime
          </p>
          {/* Indicador de estado del servidor */}
          <div className="flex items-center justify-center gap-1.5 mt-2">
            {serverStatus === 'checking' && (
              <div className="flex items-center gap-1 text-[9px] text-amber-400">
                <Icon icon="solar:loader-circle-bold" className="w-3 h-3 animate-spin" />
                <span>Verificando servidor...</span>
              </div>
            )}
            {serverStatus === 'online' && (
              <div className="flex items-center gap-1 text-[9px] text-emerald-400">
                <Icon icon="solar:check-circle-bold" className="w-3 h-3" />
                <span>Servidor en línea</span>
              </div>
            )}
            {serverStatus === 'offline' && (
              <div className="flex items-center gap-1 text-[9px] text-rose-400">
                <Icon icon="solar:danger-circle-bold" className="w-3 h-3" />
                <span>Servidor desconectado</span>
              </div>
            )}
          </div>
        </div>

        {/* Sección de Autocompletado Rápido con Iconify para Pruebas en Desarrollo */}
        <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl mb-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
              <Icon icon="solar:bolt-bold" className="w-3 h-3 text-emerald-400" />
              Acceso Rápido
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {TEST_USERS.map((u) => {
              const isSelected = usuario === u.usuario;
              return (
                <button
                  key={u.usuario}
                  type="button"
                  onClick={() => handleQuickSelect(u)}
                  className={`flex flex-col items-center gap-1 p-2 rounded-lg text-center border text-[10px] font-bold transition-all duration-150 ${u.badgeColor} ${
                    isSelected ? 'ring-2 ring-emerald-400 shadow-md shadow-emerald-500/20' : ''
                  }`}
                  title={`Seleccionar ${u.nombre} (${u.rol})`}
                >
                  <Icon icon={u.icon} className="w-5 h-5 shrink-0" />
                  <div className="w-full">
                    <p className="leading-tight font-extrabold text-[10px]">{u.nombre}</p>
                    <p className="text-[8px] opacity-70 leading-tight font-medium">{u.rol}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {serverStatus === 'offline' && (
          <div className="mb-3 p-2 bg-amber-950/60 border border-amber-800 text-amber-300 text-[10px] font-semibold rounded-lg flex items-start gap-2">
            <Icon icon="solar:server-bold" className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="font-bold">Servidor no disponible</p>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-2 p-1.5 bg-rose-950/60 border border-rose-800 text-rose-300 text-[10px] font-semibold rounded-lg flex items-center gap-1.5">
            <Icon icon="solar:danger-triangle-bold" className="w-3 h-3 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2">
          <div>
            <label className="block text-[9px] font-bold text-slate-300 mb-0.5 uppercase tracking-wider">
              Usuario
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <Icon icon="solar:user-bold" className="w-3.5 h-3.5" />
              </div>
              <input
                id="usuario"
                type="text"
                value={usuario}
                onChange={(e) => {
                  setUsuario(e.target.value);
                  setCredencialesInvalidas(false);
                  validateField('usuario', e.target.value);
                }}
                placeholder="admin, mesero1..."
                className={`w-full pl-8 pr-2.5 py-1.5 bg-slate-950/70 border rounded-md text-xs text-white focus:outline-none focus:ring-2 font-medium transition ${claseBordeCampo(usuario, liveResult.errors.usuario)}`}
              />
            </div>
            {fieldErrors.usuario && (
              <p className="text-[9px] text-rose-400 mt-0.5">{fieldErrors.usuario}</p>
            )}
          </div>

          <div>
            <label className="block text-[9px] font-bold text-slate-300 mb-0.5 uppercase tracking-wider">
              Contraseña
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <Icon icon="solar:lock-password-bold" className="w-3.5 h-3.5" />
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setCredencialesInvalidas(false);
                  validateField('password', e.target.value);
                }}
                placeholder="••••••••"
                className={`w-full pl-8 pr-2.5 py-1.5 bg-slate-950/70 border rounded-md text-xs text-white focus:outline-none focus:ring-2 font-medium transition ${claseBordeCampo(password, liveResult.errors.password)}`}
              />
            </div>
            {fieldErrors.password && (
              <p className="text-[9px] text-rose-400 mt-0.5">{fieldErrors.password}</p>
            )}
          </div>

          <div className="pt-0.5">
            <Button
              type="submit"
              isLoading={isLoading}
              disabled={serverStatus === 'offline'}
              className="w-full py-2 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-md shadow-lg shadow-emerald-600/30 text-xs transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Icon icon="solar:login-2-bold" className="w-3.5 h-3.5" />
              Iniciar Sesión
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
