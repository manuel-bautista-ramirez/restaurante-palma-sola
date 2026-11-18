import { ITEM_STATES, MESA_STATES, PEDIDO_STATES, type MesaState } from '@/constants/domain';
import type { Mesa, Pedido } from '@/services/api';

// Estados que son administrativos: no se derivan de los items del pedido
const ADMIN_MESA_STATES: ReadonlySet<MesaState> = new Set([
  MESA_STATES.OUT_OF_SERVICE,
  MESA_STATES.RESERVED,
]);

const itemsDeMesa = (mesa: Mesa, pedidos: Pedido[] | null | undefined) =>
  (pedidos ?? [])
    .filter((p) => p.mesa_id === mesa.id && p.estado !== PEDIDO_STATES.CANCELLED)
    .flatMap((p) => p.items || []);

const everyItem = (items: Pedido['items'], estado: string) =>
  items.length > 0 && items.every((i) => i.estado_item === estado);

const someItem = (items: Pedido['items'], estados: string[]) =>
  items.some((i) => estados.includes(i.estado_item));

// Deriva el estado efectivo de la mesa a partir del ciclo de vida de sus comandas.
// Función pura: sin React, sin efectos — testeable de forma aislada.
export const getEstadoEfectivoMesa = (
  mesa: Mesa,
  pedidos: Pedido[] | null | undefined,
): MesaState => {
  if (!mesa || !mesa.estado) return MESA_STATES.AVAILABLE;
  if (ADMIN_MESA_STATES.has(mesa.estado)) return mesa.estado;

  const items = itemsDeMesa(mesa, pedidos);
  if (items.length === 0) {
    return mesa.estado === MESA_STATES.AVAILABLE || mesa.estado === MESA_STATES.PAID
      ? mesa.estado
      : mesa.estado;
  }

  // Todos los items en el mismo estado
  if (everyItem(items, ITEM_STATES.SERVED)) return MESA_STATES.SERVED;
  if (everyItem(items, ITEM_STATES.READY)) return MESA_STATES.SERVED;
  if (everyItem(items, ITEM_STATES.IN_DELIVERY)) return MESA_STATES.SERVED;
  if (everyItem(items, ITEM_STATES.IN_PREPARATION)) return MESA_STATES.IN_PROGRESS;
  if (everyItem(items, ITEM_STATES.PENDING)) return MESA_STATES.OCCUPIED;
  if (everyItem(items, ITEM_STATES.DELIVERED)) return MESA_STATES.WAITING_PAYMENT;

  // Mezcla de estados: prioridad al más avanzado
  if (someItem(items, [ITEM_STATES.IN_DELIVERY])) return MESA_STATES.SERVED;
  if (someItem(items, [ITEM_STATES.READY])) return MESA_STATES.SERVED;
  if (someItem(items, [ITEM_STATES.IN_PREPARATION, ITEM_STATES.SERVED])) {
    return MESA_STATES.IN_PROGRESS;
  }
  if (someItem(items, [ITEM_STATES.PENDING])) {
    return MESA_STATES.OCCUPIED;
  }

  return mesa.estado;
};

// Label contextual del estado (p. ej. "En barra", "Llevando", "Sirviendo")
export const getEstadoMesaLabel = (
  mesa: Mesa,
  estadoEfectivo: MesaState,
  pedidos: Pedido[] | null | undefined,
  fallbackLabel?: string,
): string => {
  if (!mesa) return fallbackLabel || estadoEfectivo;
  if (ADMIN_MESA_STATES.has(estadoEfectivo)) return fallbackLabel || estadoEfectivo;

  const items = itemsDeMesa(mesa, pedidos);
  if (items.length > 0) {
    if (items.every((i) => i.estado_item === ITEM_STATES.SERVED)) return 'Sirviendo';
    if (items.every((i) => i.estado_item === ITEM_STATES.READY)) return 'En barra';
    if (items.every((i) => i.estado_item === ITEM_STATES.IN_DELIVERY)) return 'Llevando';

    if (someItem(items, [ITEM_STATES.READY])) return 'En barra';
    if (someItem(items, [ITEM_STATES.IN_DELIVERY])) return 'Llevando';
    if (someItem(items, [ITEM_STATES.SERVED])) return 'Sirviendo';
  }

  return fallbackLabel || estadoEfectivo;
};
