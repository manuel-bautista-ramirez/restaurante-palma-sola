'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import Icon from '@/components/ui/Icon';
import { api } from '@/services/api';
import ModalPortal from '@/components/ui/ModalPortal';
import { USER_ROLES, type UserRole } from '@/constants/domain';
import { useToastStore } from '@/stores/toastStore';

type ConnectionStatus = 'connected' | 'unstable' | 'disconnected';

const CROP_BOX_SIZE = 240;

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { user, logout, updateCurrentUser } = useAuthStore();
  const { addToast } = useToastStore();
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
  const [cropBox, setCropBox] = useState({ x: 0, y: 0, width: 220, height: 220 });
  const [cropShape, setCropShape] = useState<'square' | 'circle' | 'free'>('square');
  const [imageLayout, setImageLayout] = useState({
    displayWidth: 0,
    displayHeight: 0,
    offsetX: 0,
    offsetY: 0,
    naturalWidth: 0,
    naturalHeight: 0,
  });
  const [containerSize, setContainerSize] = useState(340);
  const [activeHandle, setActiveHandle] = useState<'tl' | 'tr' | 'bl' | 'br' | 'move' | null>(null);
  const dragStartRef = useRef({ startX: 0, startY: 0, boxX: 0, boxY: 0, boxW: 0, boxH: 0 });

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

    // Verificar conexión cada 15 segundos
    const interval = setInterval(checkConnection, 15000);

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

  useEffect(() => {
    if (!activeHandle) return;
    const handleGlobalUp = () => setActiveHandle(null);
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('pointercancel', handleGlobalUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('pointercancel', handleGlobalUp);
    };
  }, [activeHandle]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 20 * 1024 * 1024) {
        addToast({ title: 'Imagen muy grande', description: 'Por favor usa una imagen menor a 20MB.', type: 'warning', duration: 5000 });
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        const img = new window.Image();
        img.onload = () => {
          const cSize = typeof window !== 'undefined' ? Math.min(340, window.innerWidth - 64) : 340;
          setContainerSize(cSize);

          const fitScale = Math.min(cSize / img.naturalWidth, cSize / img.naturalHeight);
          const dWidth = Math.round(img.naturalWidth * fitScale);
          const dHeight = Math.round(img.naturalHeight * fitScale);
          const offX = Math.round((cSize - dWidth) / 2);
          const offY = Math.round((cSize - dHeight) / 2);

          setImageLayout({
            displayWidth: dWidth,
            displayHeight: dHeight,
            offsetX: offX,
            offsetY: offY,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          });

          // Iniciar recuadro al 88% del lado menor
          const initSize = Math.round(Math.min(dWidth, dHeight) * 0.88);
          setCropBox({
            x: Math.round(offX + (dWidth - initSize) / 2),
            y: Math.round(offY + (dHeight - initSize) / 2),
            width: initSize,
            height: initSize,
          });

          setImageToCrop(base64);
          setCropShape('square');
          setShowCropModal(true);
        };
        img.src = base64;
      };
      reader.onerror = () => {
        addToast({ title: 'Error', description: 'No se pudo cargar la imagen. Intenta con otra.', type: 'warning', duration: 5000 });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleStartDrag = (handle: 'tl' | 'tr' | 'bl' | 'br' | 'move', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveHandle(handle);
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      boxX: cropBox.x,
      boxY: cropBox.y,
      boxW: cropBox.width,
      boxH: cropBox.height,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeHandle) return;
    const dx = e.clientX - dragStartRef.current.startX;
    const dy = e.clientY - dragStartRef.current.startY;
    const { boxX, boxY, boxW, boxH } = dragStartRef.current;

    const minSize = 44;
    const minX = imageLayout.offsetX;
    const maxX = imageLayout.offsetX + imageLayout.displayWidth;
    const minY = imageLayout.offsetY;
    const maxY = imageLayout.offsetY + imageLayout.displayHeight;

    if (activeHandle === 'move') {
      const newX = Math.max(minX, Math.min(maxX - boxW, boxX + dx));
      const newY = Math.max(minY, Math.min(maxY - boxH, boxY + dy));
      setCropBox((prev) => ({ ...prev, x: newX, y: newY }));
      return;
    }

    if (cropShape === 'free') {
      let newX = boxX;
      let newY = boxY;
      let newW = boxW;
      let newH = boxH;

      if (activeHandle === 'br') {
        newW = Math.max(minSize, Math.min(maxX - boxX, boxW + dx));
        newH = Math.max(minSize, Math.min(maxY - boxY, boxH + dy));
      } else if (activeHandle === 'bl') {
        const targetX = Math.max(minX, Math.min(boxX + boxW - minSize, boxX + dx));
        newW = boxX + boxW - targetX;
        newX = targetX;
        newH = Math.max(minSize, Math.min(maxY - boxY, boxH + dy));
      } else if (activeHandle === 'tr') {
        newW = Math.max(minSize, Math.min(maxX - boxX, boxW + dx));
        const targetY = Math.max(minY, Math.min(boxY + boxH - minSize, boxY + dy));
        newH = boxY + boxH - targetY;
        newY = targetY;
      } else if (activeHandle === 'tl') {
        const targetX = Math.max(minX, Math.min(boxX + boxW - minSize, boxX + dx));
        const targetY = Math.max(minY, Math.min(boxY + boxH - minSize, boxY + dy));
        newW = boxX + boxW - targetX;
        newH = boxY + boxH - targetY;
        newX = targetX;
        newY = targetY;
      }

      setCropBox({ x: newX, y: newY, width: newW, height: newH });
    } else {
      // Proporcional 1:1 (Cuadrado o Redondo)
      if (activeHandle === 'br') {
        const delta = Math.max(dx, dy);
        const maxAllowed = Math.min(maxX - boxX, maxY - boxY);
        const newSize = Math.max(minSize, Math.min(maxAllowed, boxW + delta));
        setCropBox({ x: boxX, y: boxY, width: newSize, height: newSize });
      } else if (activeHandle === 'tl') {
        const delta = Math.min(dx, dy);
        const anchorX = boxX + boxW;
        const anchorY = boxY + boxH;
        const maxAllowed = Math.min(anchorX - minX, anchorY - minY);
        const newSize = Math.max(minSize, Math.min(maxAllowed, boxW - delta));
        setCropBox({
          x: anchorX - newSize,
          y: anchorY - newSize,
          width: newSize,
          height: newSize,
        });
      } else if (activeHandle === 'tr') {
        const delta = (dx - dy) / 2;
        const anchorX = boxX;
        const anchorY = boxY + boxH;
        const maxAllowed = Math.min(maxX - anchorX, anchorY - minY);
        const newSize = Math.max(minSize, Math.min(maxAllowed, boxW + delta));
        setCropBox({
          x: anchorX,
          y: anchorY - newSize,
          width: newSize,
          height: newSize,
        });
      } else if (activeHandle === 'bl') {
        const delta = (-dx + dy) / 2;
        const anchorX = boxX + boxW;
        const anchorY = boxY;
        const maxAllowed = Math.min(anchorX - minX, maxY - anchorY);
        const newSize = Math.max(minSize, Math.min(maxAllowed, boxW + delta));
        setCropBox({
          x: anchorX - newSize,
          y: anchorY,
          width: newSize,
          height: newSize,
        });
      }
    }
  };

  const handlePointerUp = () => {
    setActiveHandle(null);
  };

  const handleSwitchShape = (shape: 'square' | 'circle' | 'free') => {
    setCropShape(shape);
    if (shape === 'square' || shape === 'circle') {
      const size = Math.min(cropBox.width, cropBox.height);
      setCropBox((prev) => ({
        ...prev,
        width: size,
        height: size,
      }));
    }
  };

  const handleResetCrop = () => {
    if (!imageLayout.displayWidth || !imageLayout.displayHeight) return;
    const initSize = Math.round(
      Math.min(imageLayout.displayWidth, imageLayout.displayHeight) * 0.88
    );
    setCropBox({
      x: Math.round(imageLayout.offsetX + (imageLayout.displayWidth - initSize) / 2),
      y: Math.round(imageLayout.offsetY + (imageLayout.displayHeight - initSize) / 2),
      width: initSize,
      height: initSize,
    });
  };

  const handleCropImage = () => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !imageLayout.naturalWidth || !imageLayout.displayWidth) return;

    const img = new window.Image();
    img.onload = () => {
      const outWidth = 400;
      const aspectRatio = cropBox.height / cropBox.width;
      const outHeight = Math.round(outWidth * aspectRatio);
      canvas.width = outWidth;
      canvas.height = outHeight;

      const scaleX = imageLayout.naturalWidth / imageLayout.displayWidth;
      const scaleY = imageLayout.naturalHeight / imageLayout.displayHeight;

      const relativeX = cropBox.x - imageLayout.offsetX;
      const relativeY = cropBox.y - imageLayout.offsetY;

      const sourceX = Math.max(0, relativeX * scaleX);
      const sourceY = Math.max(0, relativeY * scaleY);
      const sourceWidth = Math.min(img.naturalWidth - sourceX, cropBox.width * scaleX);
      const sourceHeight = Math.min(img.naturalHeight - sourceY, cropBox.height * scaleY);

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      ctx.drawImage(
        img,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        outWidth,
        outHeight
      );

      const croppedBase64 = canvas.toDataURL('image/jpeg', 0.92);
      setPhotoPreview(croppedBase64);
      setEditPhoto(croppedBase64);
      setShowCropModal(false);
    };
    img.src = imageToCrop;
  };

  const handleSaveProfile = async () => {
    try {
      const result = await api.updateProfile(editName);
      // El servidor renueva la cookie httpOnly; aquí solo se actualiza el usuario en el store
      updateCurrentUser(result.user);

      // Si hay una foto nueva, actualizarla
      if (editPhoto && editPhoto !== user?.foto_url) {
        const photoResult = await api.updateProfilePhoto(editPhoto);
        updateCurrentUser(photoResult.user);
      }

      setShowProfileModal(false);
    } catch (error) {
      console.error('Error al guardar perfil:', error);
      addToast({ title: 'Error', description: 'No se pudo guardar el perfil. Intenta nuevamente.', type: 'warning', duration: 5000 });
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

  const navItems: { label: string; shortLabel: string; path: string; icon: string; roles: UserRole[] }[] = [
    {
      label: 'Plano de Mesas',
      shortLabel: 'Mesas',
      path: '/mesas',
      icon: 'solar:server-square-bold',
      roles: [USER_ROLES.WAITER, USER_ROLES.ADMIN],
    },
    {
      label: 'Cocina KDS',
      shortLabel: 'Cocina',
      path: '/cocina',
      icon: 'solar:chef-hat-bold',
      roles: [USER_ROLES.COOK, USER_ROLES.ADMIN],
    },
    {
      label: 'Bar BDS',
      shortLabel: 'Bar',
      path: '/bar',
      icon: 'solar:cup-hot-bold',
      roles: [USER_ROLES.BARTENDER, USER_ROLES.ADMIN],
    },
    {
      label: 'Caja y Cobro',
      shortLabel: 'Caja',
      path: '/caja',
      icon: 'solar:cash-out-bold',
      roles: [USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER],
    },
    {
      label: 'Ventas y Tickets',
      shortLabel: 'Ventas',
      path: '/ventas',
      icon: 'solar:bill-check-bold',
      roles: [USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER],
    },
    {
      label: 'Inventario',
      shortLabel: 'Inv',
      path: '/inventario',
      icon: 'solar:box-bold',
      roles: [USER_ROLES.ADMIN],
    },
    {
      label: 'Reportes',
      shortLabel: 'Rep',
      path: '/reportes',
      icon: 'solar:chart-bold',
      roles: [USER_ROLES.ADMIN],
    },
    {
      label: 'Administración',
      shortLabel: 'Admin',
      path: '/admin',
      icon: 'solar:settings-bold',
      roles: [USER_ROLES.ADMIN],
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

      {/* Modal de Recorte de Imagen con tiradores en las esquinas */}
      {showCropModal && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-110 flex items-center justify-center bg-black/90 p-3 sm:p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowCropModal(false);
            }}
          >
            <div className="bg-slate-900 border border-slate-700 rounded-3xl shadow-2xl w-full max-w-md p-4 sm:p-6 mx-auto">
              {/* Encabezado */}
              <div className="flex justify-between items-center mb-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    <Icon icon="solar:crop-minimalistic-bold" className="w-5 h-5 text-emerald-400" />
                    <span>Recortar Foto</span>
                  </h2>
                  <p className="text-xs text-slate-400">Arrastra desde las esquinas para ajustar el tamaño</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCropModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
                  title="Cerrar"
                >
                  <Icon icon="solar:close-circle-bold" className="w-6 h-6" />
                </button>
              </div>

              <div className="space-y-3">
                {/* Selector de modo de recorte */}
                <div className="flex items-center justify-center gap-1.5 p-1 bg-slate-950/80 rounded-2xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleSwitchShape('square')}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      cropShape === 'square'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon icon="solar:square-bold" className="w-3.5 h-3.5" />
                    <span>Cuadrado</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchShape('circle')}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      cropShape === 'circle'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon icon="solar:circle-bold" className="w-3.5 h-3.5" />
                    <span>Redondo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchShape('free')}
                    className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                      cropShape === 'free'
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon icon="solar:maximize-square-bold" className="w-3.5 h-3.5" />
                    <span>Libre</span>
                  </button>
                </div>

                {/* Área interactiva de recorte */}
                <div
                  style={{ width: `${containerSize}px`, height: `${containerSize}px` }}
                  className="relative mx-auto bg-slate-950 rounded-2xl overflow-hidden select-none touch-none border border-slate-800 shadow-inner"
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                >
                  {/* Imagen posicionada */}
                  {imageToCrop && imageLayout.displayWidth > 0 && (
                    <img
                      src={imageToCrop}
                      alt="Ajuste de foto"
                      draggable={false}
                      className="pointer-events-none select-none max-w-none max-h-none absolute"
                      style={{
                        left: `${imageLayout.offsetX}px`,
                        top: `${imageLayout.offsetY}px`,
                        width: `${imageLayout.displayWidth}px`,
                        height: `${imageLayout.displayHeight}px`,
                      }}
                    />
                  )}

                  {/* Recuadro de recorte con tiradores en las esquinas */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `${cropBox.x}px`,
                      top: `${cropBox.y}px`,
                      width: `${cropBox.width}px`,
                      height: `${cropBox.height}px`,
                      boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.78)',
                    }}
                    className={`border-2 border-emerald-400 select-none ${
                      cropShape === 'circle' ? 'rounded-full' : 'rounded-lg'
                    }`}
                  >
                    {/* Área central para mover el recorte */}
                    <div
                      className="w-full h-full cursor-move flex items-center justify-center touch-none"
                      onPointerDown={(e) => handleStartDrag('move', e)}
                    >
                      {/* Cuadrícula regla de tercios */}
                      <div
                        className={`w-full h-full grid grid-cols-3 grid-rows-3 pointer-events-none opacity-25 ${
                          cropShape === 'circle' ? 'rounded-full overflow-hidden' : ''
                        }`}
                      >
                        <div className="border-r border-b border-white"></div>
                        <div className="border-r border-b border-white"></div>
                        <div className="border-b border-white"></div>
                        <div className="border-r border-b border-white"></div>
                        <div className="border-r border-b border-white"></div>
                        <div className="border-b border-white"></div>
                        <div className="border-r border-white"></div>
                        <div className="border-r border-white"></div>
                        <div></div>
                      </div>
                    </div>

                    {/* Tirador Esquina Superior Izquierda (TL) */}
                    <div
                      className="absolute -top-3.5 -left-3.5 w-8 h-8 flex items-center justify-center cursor-nwse-resize z-30 group touch-none"
                      onPointerDown={(e) => handleStartDrag('tl', e)}
                      title="Arrastrar esquina superior izquierda"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-emerald-500 rounded-full shadow-lg group-hover:scale-130 transition-transform" />
                      <div className="absolute top-3.5 left-3.5 w-3 h-3 border-t-2 border-l-2 border-emerald-300 pointer-events-none" />
                    </div>

                    {/* Tirador Esquina Superior Derecha (TR) */}
                    <div
                      className="absolute -top-3.5 -right-3.5 w-8 h-8 flex items-center justify-center cursor-nesw-resize z-30 group touch-none"
                      onPointerDown={(e) => handleStartDrag('tr', e)}
                      title="Arrastrar esquina superior derecha"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-emerald-500 rounded-full shadow-lg group-hover:scale-130 transition-transform" />
                      <div className="absolute top-3.5 right-3.5 w-3 h-3 border-t-2 border-r-2 border-emerald-300 pointer-events-none" />
                    </div>

                    {/* Tirador Esquina Inferior Izquierda (BL) */}
                    <div
                      className="absolute -bottom-3.5 -left-3.5 w-8 h-8 flex items-center justify-center cursor-nesw-resize z-30 group touch-none"
                      onPointerDown={(e) => handleStartDrag('bl', e)}
                      title="Arrastrar esquina inferior izquierda"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-emerald-500 rounded-full shadow-lg group-hover:scale-130 transition-transform" />
                      <div className="absolute bottom-3.5 left-3.5 w-3 h-3 border-b-2 border-l-2 border-emerald-300 pointer-events-none" />
                    </div>

                    {/* Tirador Esquina Inferior Derecha (BR) */}
                    <div
                      className="absolute -bottom-3.5 -right-3.5 w-8 h-8 flex items-center justify-center cursor-nwse-resize z-30 group touch-none"
                      onPointerDown={(e) => handleStartDrag('br', e)}
                      title="Arrastrar esquina inferior derecha"
                    >
                      <div className="w-3.5 h-3.5 bg-white border-2 border-emerald-500 rounded-full shadow-lg group-hover:scale-130 transition-transform" />
                      <div className="absolute bottom-3.5 right-3.5 w-3 h-3 border-b-2 border-r-2 border-emerald-300 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Barra de indicaciones y botón restablecer */}
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Icon icon="solar:hand-shake-bold" className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Arrastra las 4 esquinas o el centro</span>
                  </p>
                  <button
                    type="button"
                    onClick={handleResetCrop}
                    className="text-[11px] font-bold text-slate-400 hover:text-white px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition cursor-pointer"
                  >
                    Restablecer
                  </button>
                </div>

                {/* Botones de acción */}
                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCropModal(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 font-bold text-xs sm:text-sm hover:bg-slate-800 transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleCropImage}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-950/40 transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Icon icon="solar:check-read-bold" className="w-4 h-4" />
                    <span>Aplicar Recorte</span>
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
