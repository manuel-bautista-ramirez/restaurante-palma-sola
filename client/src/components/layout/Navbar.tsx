'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import Icon from '@/components/ui/Icon';
import { api } from '@/services/api';
import ModalPortal from '@/components/ui/ModalPortal';

type ConnectionStatus = 'connected' | 'unstable' | 'disconnected';

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { user, logout, updateCurrentUser } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connected');
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editName, setEditName] = useState(user?.nombre || '');
  const [editPhoto, setEditPhoto] = useState(user?.foto_url || '');
  const [photoPreview, setPhotoPreview] = useState(user?.foto_url || '');
  const [showCropModal, setShowCropModal] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string>('');
  const [cropPosition, setCropPosition] = useState({ x: 0, y: 0, scale: 1 });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const isOnline = await api.checkServerHealth();
        if (isOnline) {
          setConnectionStatus('connected');
          setConsecutiveFailures(0);
        } else {
          setConsecutiveFailures(prev => {
            if (prev >= 2) {
              setConnectionStatus('unstable');
            }
            if (prev >= 5) {
              setConnectionStatus('disconnected');
            }
            return prev + 1;
          });
        }
      } catch (error) {
        setConsecutiveFailures(prev => {
          if (prev >= 2) {
            setConnectionStatus('unstable');
          }
          if (prev >= 5) {
            setConnectionStatus('disconnected');
          }
          return prev + 1;
        });
      }
    };

    // Verificar conexión al montar
    checkConnection();

    // Verificar conexión cada 5 segundos
    const interval = setInterval(checkConnection, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };
  
  const handleProfileClick = () => {
    setEditName(user?.nombre || '');
    setEditPhoto(user?.foto_url || '');
    setPhotoPreview(user?.foto_url || '');
    setShowProfileModal(true);
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validar tamaño máximo (20MB)
      if (file.size > 20 * 1024 * 1024) {
        alert('La imagen es muy grande. Por favor usa una imagen menor a 20MB.');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setImageToCrop(base64);
        setCropPosition({ x: 0, y: 0, scale: 1 });
        setShowCropModal(true);
      };
      reader.onerror = () => {
        alert('Error al cargar la imagen. Por favor intenta con otra.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCropImage = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new window.Image();
    img.onload = () => {
      const size = 200; // Tamaño final de la imagen
      canvas.width = size;
      canvas.height = size;

      const cropSize = size / cropPosition.scale;
      const cropX = (img.width - cropSize) / 2 + cropPosition.x;
      const cropY = (img.height - cropSize) / 2 + cropPosition.y;

      ctx.drawImage(
        img,
        cropX,
        cropY,
        cropSize,
        cropSize,
        0,
        0,
        size,
        size
      );

      const croppedBase64 = canvas.toDataURL('image/jpeg', 0.9);
      setPhotoPreview(croppedBase64);
      setEditPhoto(croppedBase64);
      setShowCropModal(false);
    };
    img.src = imageToCrop;
  };

  const handleSaveProfile = async () => {
    try {
      const result = await api.updateProfile(editName);
      // Actualizar el token y el usuario en el store
      api.setToken(result.token);
      updateCurrentUser(result.user);

      // Si hay una foto nueva, actualizarla
      if (editPhoto && editPhoto !== user?.foto_url) {
        const photoResult = await api.updateProfilePhoto(editPhoto);
        updateCurrentUser(photoResult.user);
      }

      setShowProfileModal(false);
    } catch (error) {
      console.error('Error al guardar perfil:', error);
      alert('Error al guardar el perfil. Por favor intenta nuevamente.');
    }
  };

  const getConnectionColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'border-emerald-600/40 bg-emerald-950/60 text-emerald-400';
      case 'unstable':
        return 'border-amber-600/40 bg-amber-950/60 text-amber-400';
      case 'disconnected':
        return 'border-rose-600/40 bg-rose-950/60 text-rose-400';
    }
  };

  const getConnectionIcon = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'solar:wi-fi-bold';
      case 'unstable':
        return 'solar:danger-circle-bold';
      case 'disconnected':
        return 'solar:close-circle-bold';
    }
  };

  const getConnectionTitle = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'Sistema Conectado';
      case 'unstable':
        return 'Conexión Inestable';
      case 'disconnected':
        return 'Sin Conexión';
    }
  };

  const navItems = [
    {
      label: 'Plano de Mesas',
      shortLabel: 'Mesas',
      path: '/mesas',
      icon: 'solar:server-square-bold',
      roles: ['mesero', 'administrador'],
    },
    {
      label: 'Cocina KDS',
      shortLabel: 'Cocina',
      path: '/cocina',
      icon: 'solar:chef-hat-bold',
      roles: ['cocinero', 'administrador'],
    },
    {
      label: 'Bar BDS',
      shortLabel: 'Bar',
      path: '/bar',
      icon: 'solar:cup-hot-bold',
      roles: ['barman', 'administrador'],
    },
    {
      label: 'Caja y Cobro',
      shortLabel: 'Caja',
      path: '/caja',
      icon: 'solar:cash-out-bold',
      roles: ['cajero', 'administrador', 'mesero'],
    },
    {
      label: 'Ventas y Tickets',
      shortLabel: 'Ventas',
      path: '/ventas',
      icon: 'solar:bill-check-bold',
      roles: ['cajero', 'administrador', 'mesero'],
    },
    {
      label: 'Inventario',
      shortLabel: 'Inv',
      path: '/inventario',
      icon: 'solar:box-bold',
      roles: ['administrador'],
    },
    {
      label: 'Reportes',
      shortLabel: 'Rep',
      path: '/reportes',
      icon: 'solar:chart-bold',
      roles: ['administrador'],
    },
    {
      label: 'Administración',
      shortLabel: 'Admin',
      path: '/admin',
      icon: 'solar:settings-bold',
      roles: ['administrador'],
    },
  ];

  const visibleItems = mounted && user
    ? navItems.filter((item) => item.roles.includes(user.rol))
    : [];

  return (
    <header className="bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 text-white shadow-xl sticky top-0 z-50 transition-all">
      <div className="max-w-[1600px] w-full mx-auto px-1.5 sm:px-4 lg:px-6">
        <div className="relative flex justify-between items-center h-11 sm:h-14 md:h-16 gap-1 sm:gap-2 lg:gap-4">
          {/* Logo y Nombre */}
          <Link href="/mesas" className="flex items-center gap-1 sm:gap-2.5 group shrink-0">
            <div className="w-5 h-5 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-xl overflow-hidden bg-slate-800 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0 border border-slate-700/60">
              <Image
                src="/wallpapers/logo.jpg"
                alt="Logo Restaurant Palma Sola"
                width={36}
                height={36}
                className="w-full h-full object-contain"
                style={{ width: 'auto', height: 'auto' }}
              />
            </div>
            <div className="flex items-center">
              <span className="hidden xl:inline font-black text-sm tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                RESTAURANTE PALMA SOLA
              </span>
              <span className="hidden sm:inline xl:hidden font-black text-xs lg:text-sm tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                LA PALMA SOLA
              </span>
              <span className="inline sm:hidden font-black text-[9px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                LA PALMA SOLA
              </span>
            </div>
          </Link>

          {/* Estado en vivo (Desktop/Tablet) */}
          <div className={`absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold shadow-inner shrink-0 md:flex ${getConnectionColor()}`} title={getConnectionTitle()}>
            {connectionStatus === 'connected' && (
              <span className="relative flex h-2 w-2 self-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            )}
            {connectionStatus === 'unstable' && (
              <Icon icon="solar:danger-circle-bold" className="text-amber-400 text-xs" />
            )}
            <Icon icon={getConnectionIcon()} className={`block w-3.5 h-3.5 shrink-0 self-center ${connectionStatus === 'connected' ? 'text-emerald-400' : connectionStatus === 'unstable' ? 'text-amber-400' : 'text-rose-400'}`} />
            <span className="text-[11px] font-bold hidden md:inline">{connectionStatus === 'connected' ? 'Sistema Conectado' : connectionStatus === 'unstable' ? 'Inestable' : 'Desconectado'}</span>
            <span className="text-[9px] font-bold md:hidden">{connectionStatus === 'connected' ? 'Conectado' : connectionStatus === 'unstable' ? 'Inestable' : 'Offline'}</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Perfil */}
            {mounted && user && (
              <button
                onClick={handleProfileClick}
                className="relative flex items-center gap-0.5 sm:gap-2 shrink-0 cursor-pointer hover:bg-slate-800/50 rounded-lg px-0.5 py-1 transition-colors"
                title="Ver perfil"
              >
                <div className="flex items-center gap-0.5 sm:gap-2">
                  <div className="w-5 h-5 sm:w-8 sm:h-8 rounded-xl bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0 shadow-inner overflow-hidden">
                    {user?.foto_url ? (
                      <img
                        src={user.foto_url}
                        alt="Foto de perfil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Icon icon="solar:user-bold" className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                    )}
                  </div>
                  <div className="hidden sm:flex shrink-0 flex-col justify-center items-start">
                    <p className="whitespace-nowrap text-xs font-bold text-slate-200 max-w-none truncate">
                      {user.nombre.replace(/\s*\([^)]*\)/g, '')}
                    </p>
                    <p className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-wider">
                      {user.rol}
                    </p>
                  </div>
                </div>
              </button>
            )}
            {mounted && user && (
              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="flex shrink-0 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-950/50 px-1 py-1.5 sm:px-2.5 sm:py-1.5 text-rose-300 transition-all hover:border-rose-400/80 hover:bg-rose-900/70 hover:text-white cursor-pointer shadow-sm active:scale-95"
              >
                <Icon icon="solar:logout-2-bold" className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" />
                <span className="hidden sm:inline text-[9px] sm:text-xs font-bold ml-0.5">Salir</span>
              </button>
            )}
          </div>
        </div>

        {/* Estado en vivo móvil */}
        <div className="flex justify-center border-t border-slate-800/60 py-1 md:hidden">
          <div className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${getConnectionColor()}`} title={getConnectionTitle()} aria-label={getConnectionTitle()}>
            {connectionStatus === 'connected' && (
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
              </span>
            )}
            {connectionStatus === 'unstable' && (
              <Icon icon="solar:danger-circle-bold" className="text-amber-400" />
            )}
            <Icon icon={getConnectionIcon()} className={`h-3 w-3 ${connectionStatus === 'connected' ? 'text-emerald-400' : connectionStatus === 'unstable' ? 'text-amber-400' : 'text-rose-400'}`} />
            <span>{connectionStatus === 'connected' ? 'Sistema Conectado' : connectionStatus === 'unstable' ? 'Inestable' : 'Sin conexión'}</span>
          </div>
        </div>

        {/* Navegación de escritorio: ocupa el ancho disponible y se ajusta sin scroll */}
        <nav className="hidden md:flex w-full flex-wrap items-center justify-center gap-1.5 lg:gap-2 pb-2.5 pt-0.5">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs xl:text-[13px] font-bold whitespace-nowrap transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                <Icon icon={item.icon} className="w-4 h-4 shrink-0" />
                <span className="hidden lg:inline">{item.label}</span>
                <span className="inline lg:hidden">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* Barra de Navegación Móvil Inferior */}
        <div className="md:hidden flex items-center justify-center py-1.5 border-t border-slate-800/80 gap-1 overflow-x-auto overflow-y-hidden w-full no-scrollbar allow-scroll-x">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg text-[9px] font-bold transition-all shrink-0 min-w-fit ${
                  isActive
                    ? 'text-emerald-400 bg-emerald-950/40 border border-emerald-500/30 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon icon={item.icon} className="w-3.5 h-3.5" />
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Modal de Perfil */}
      {showProfileModal && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-100 flex items-center justify-center bg-black p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowProfileModal(false);
            }}
          >
            <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md sm:w-1/2 sm:max-w-2xl p-6 mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">Perfil</h2>
              <button
                onClick={() => setShowProfileModal(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <Icon icon="solar:close-circle-bold" className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Foto de perfil */}
              <div className="flex flex-col items-center gap-3">
                <div className="relative group cursor-pointer">
                  <div className="w-24 h-24 rounded-full bg-slate-800 border-2 border-emerald-500/30 flex items-center justify-center overflow-hidden">
                    {photoPreview ? (
                      <img
                        src={photoPreview}
                        alt="Foto de perfil"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Icon icon="solar:user-bold" className="w-12 h-12 text-emerald-400" />
                    )}
                  </div>
                  <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Icon icon="solar:camera-bold" className="w-8 h-8 text-white" />
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
                <p className="text-xs text-slate-400">Haz clic para cambiar la foto</p>
              </div>

              {/* Nombre */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">Nombre</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none transition-colors"
                  placeholder="Tu nombre"
                />
              </div>

              {/* Rol (solo lectura) */}
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">Rol</label>
                <div className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2 text-sm text-emerald-400 font-bold uppercase tracking-wider">
                  {user?.rol}
                </div>
              </div>

              {/* Botones */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setShowProfileModal(false)}
                  className="flex-1 px-4 py-2 rounded-lg border border-slate-600 text-slate-300 font-bold text-sm hover:bg-slate-800 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSaveProfile}
                  className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-500 transition-colors"
                >
                  Guardar
                </button>
              </div>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* Modal de Recorte de Imagen */}
      {showCropModal && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowCropModal(false);
            }}
          >
            <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg p-6 mx-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold text-white">Ajustar Foto de Perfil</h2>
                <button
                  onClick={() => setShowCropModal(false)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <Icon icon="solar:close-circle-bold" className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Área de recorte */}
                <div className="relative w-full aspect-square bg-slate-800 rounded-lg overflow-hidden cursor-move select-none"
                     onMouseDown={(e) => {
                       const startX = e.clientX;
                       const startY = e.clientY;
                       const startPosX = cropPosition.x;
                       const startPosY = cropPosition.y;

                       const handleMouseMove = (moveEvent: MouseEvent) => {
                         const dx = (moveEvent.clientX - startX) / cropPosition.scale;
                         const dy = (moveEvent.clientY - startY) / cropPosition.scale;
                         setCropPosition({
                           ...cropPosition,
                           x: startPosX + dx,
                           y: startPosY + dy
                         });
                       };

                       const handleMouseUp = () => {
                         document.removeEventListener('mousemove', handleMouseMove);
                         document.removeEventListener('mouseup', handleMouseUp);
                       };

                       document.addEventListener('mousemove', handleMouseMove);
                       document.addEventListener('mouseup', handleMouseUp);
                     }}
                >
                  <img
                    src={imageToCrop}
                    alt="Imagen a recortar"
                    className="absolute inset-0 w-full h-full object-contain"
                    style={{
                      transform: `translate(${cropPosition.x}px, ${cropPosition.y}px) scale(${cropPosition.scale})`,
                    }}
                    draggable={false}
                  />
                  {/* Marco de recorte circular */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-48 rounded-full border-4 border-emerald-500 shadow-lg shadow-emerald-500/50"></div>
                  </div>
                </div>

                {/* Controles de zoom */}
                <div className="flex items-center gap-3">
                  <Icon icon="solar:minus-circle-bold" className="text-slate-400" />
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.1"
                    value={cropPosition.scale}
                    onChange={(e) => setCropPosition({ ...cropPosition, scale: parseFloat(e.target.value) })}
                    className="flex-1 h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                  />
                  <Icon icon="solar:add-circle-bold" className="text-slate-400" />
                </div>

                <p className="text-xs text-slate-400 text-center">
                  Arrastra la imagen para moverla y usa el slider para hacer zoom
                </p>

                {/* Botones */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowCropModal(false)}
                    className="flex-1 px-4 py-2 rounded-lg border border-slate-600 text-slate-300 font-bold text-sm hover:bg-slate-800 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={handleCropImage}
                    className="flex-1 px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-500 transition-colors"
                  >
                    Aplicar Recorte
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </header>
  );
}
