import { CookieOptions } from 'express';

// Configuración centralizada de cookies para mantener consistencia
// y seguir el principio Open/Closed (fácil de extender sin modificar)
export const getCookieConfig = (): CookieOptions => {
  const isProduction = process.env.NODE_ENV === 'production';
  const isDevelopment = !isProduction;
  
  // En desarrollo, permitir cookies entre puertos en la misma IP
  // En producción, mantener seguridad estricta
  const sameSitePolicy = isDevelopment ? 'lax' : 'strict';
  
  return {
    httpOnly: true,
    secure: isProduction, // Solo HTTPS en producción
    sameSite: sameSitePolicy,
    maxAge: 8 * 60 * 60 * 1000, // 8 horas en milisegundos
    path: '/'
  };
};

// Configuración específica para diferentes contextos
export const getLoginCookieConfig = (): CookieOptions => {
  const baseConfig = getCookieConfig();
  return {
    ...baseConfig,
    // Cookies de login pueden tener políticas diferentes si es necesario
  };
};

export const getLogoutCookieConfig = (): CookieOptions => {
  const baseConfig = getCookieConfig();
  return {
    ...baseConfig,
    maxAge: 0 // Para logout, la cookie expira inmediatamente
  };
};
