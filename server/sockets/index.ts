import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { eventBus, type DomainEvents } from '../core/events/eventBus.js';
import { verificarTokenPayload, JwtUserPayload } from '../core/middlewares/auth.js';
import { SOCKET_ROOMS, PRODUCT_AREAS, ITEM_STATES, ITEM_EVENT_STATES, SOCKET_USER_PREFIX, SOCKET_MESSAGES } from '../constants/index.js';
import { buildAllowedOrigins, isOriginAllowed, corsRejectionError } from '../config/cors.js';
import { MesasEnTiempoRealTracker } from './mesasTracker.js';
import type { PedidoEntity, DetallePedidoEntity } from '../repositories/interfaces/IPedidosRepository.js';
import type { ItemState } from '../constants/index.js';

/** Extrae el JWT del handshake: auth.token > Authorization header > cookie httpOnly > query. */
const extractAuthToken = (socket: Socket): string | null => {
    const authToken = socket.handshake.auth?.token;
    const headerToken = socket.handshake.headers?.authorization;
    const queryToken = socket.handshake.query?.token;
    const cookieHeader = socket.handshake.headers?.cookie || '';
    const cookieMatch = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);
    const cookieToken = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;

    return (typeof authToken === 'string' && authToken)
        || (typeof headerToken === 'string' && headerToken.replace(/^Bearer\s+/i, ''))
        || cookieToken
        || (typeof queryToken === 'string' && queryToken)
        || null;
};

/** Payload de comanda compartido por cocina y bar (solo cambia la lista de items). */
const buildComandaPayload = (pedido: PedidoEntity, items: DetallePedidoEntity[]) => ({
    pedido_id: pedido.id,
    mesa_numero: pedido.mesa_numero,
    mesero_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
    mesero_responsable_id: pedido.mesa_mesero_id ?? pedido.mesero_id,
    mesero_responsable_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
    mesero_ayudante_nombre: pedido.mesero_id !== (pedido.mesa_mesero_id ?? pedido.mesero_id)
        ? pedido.mesero_nombre
        : null,
    items,
    hora: pedido.fecha_creacion
});

const salaPorArea = (area?: string) =>
    area === PRODUCT_AREAS.KITCHEN ? SOCKET_ROOMS.COOK : SOCKET_ROOMS.BARTENDER;

export function setupSockets(httpServer: HttpServer): SocketIOServer {
    // Misma política de orígenes que Express (config/cors.ts)
    const allowedOrigins = buildAllowedOrigins();

    const io = new SocketIOServer(httpServer, {
        // Ruta exclusiva para Socket.IO
        path: '/ws',

        cors: {
            origin: function (origin, callback) {
                if (isOriginAllowed(origin, allowedOrigins)) {
                    callback(null, true);
                } else {
                    callback(corsRejectionError(origin));
                }
            },
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    const mesasTracker = new MesasEnTiempoRealTracker(io);

    // ==========================================
    // AUTENTICACIÓN DE CONEXIONES WEBSOCKET
    // ==========================================
    io.use(async (socket, next) => {
        try {
            const token = extractAuthToken(socket);
            if (!token) {
                return next(new Error(SOCKET_MESSAGES.AUTH_REQUIRED));
            }

            const payload = await verificarTokenPayload(token);
            if (!payload) {
                return next(new Error(SOCKET_MESSAGES.TOKEN_INVALID_OR_EXPIRED));
            }

            socket.data.user = payload;
            next();
        } catch {
            next(new Error(SOCKET_MESSAGES.AUTH_ERROR));
        }
    });

    // ==========================================
    // SUSCRIPCIÓN AL BUS DE EVENTOS DE DOMINIO
    // ==========================================

    // 1. Cuando se crea una nueva comanda
    eventBus.onEvent('pedido:creado', ({ pedido }) => {
        const itemsCocina = pedido.items?.filter(i => i.area === PRODUCT_AREAS.KITCHEN) || [];
        const itemsBar = pedido.items?.filter(i => i.area === PRODUCT_AREAS.BAR) || [];

        if (itemsCocina.length > 0) {
            io.to(SOCKET_ROOMS.COOK).emit('comanda_cocina', buildComandaPayload(pedido, itemsCocina));
        }
        if (itemsBar.length > 0) {
            io.to(SOCKET_ROOMS.BARTENDER).emit('comanda_bar', buildComandaPayload(pedido, itemsBar));
        }

        // Notificar a meseros y administradores
        io.to(SOCKET_ROOMS.WAITER).emit('comanda_creada', pedido);
        io.to(SOCKET_ROOMS.ADMIN).emit('comanda_creada', pedido);
    });

    // 2. Cuando cambia el estado de un item
    eventBus.onEvent('item:estado_cambiado', (data) => {
        const salaArea = salaPorArea(data.area);
        io.to(salaArea).emit('item_estado_cambiado_area', data);

        if (data.estado === ITEM_STATES.READY) {
            notificarItemListo(io, data, salaArea);
        }

        // Todos los estados notifican a todos los clientes para actualizar vistas
        io.emit('item_estado_actualizado', data);
    });

    // Cuando se elimina un item de un pedido antes de prepararlo
    eventBus.onEvent('item:eliminado', (data) => {
        io.to(salaPorArea(data.area)).emit('item_eliminado', data);
        io.emit('item_estado_actualizado', { ...data, estado: ITEM_EVENT_STATES.ELIMINADO });
        io.emit('comanda_creada', data);
    });

    // Cuando se cambia un item de un pedido por otro platillo
    eventBus.onEvent('item:cambiado', (data) => {
        io.to(salaPorArea(data.area)).emit('item_cambiado', data);
        io.emit('item_estado_actualizado', { ...data, estado: ITEM_EVENT_STATES.CAMBIADO });
        io.emit('comanda_creada', data);
    });

    // 3. Cuando cambia el estado de una mesa
    eventBus.onEvent('mesa:estado_cambiado', (data) => {
        io.emit('estado_mesa_actualizado', data);
    });

    // 4. Cuando se procesa un pago pendiente
    eventBus.onEvent('pago:pendiente', (data) => {
        io.emit('pago_pendiente', data);
    });

    // 7. Cuando un usuario es desactivado o eliminado por el administrador
    eventBus.onEvent('usuario:desactivado', (data) => {
        console.log(`Cerrando sesión forzosa por WebSockets para usuario ${data.userId}: ${data.motivo}`);
        io.to(`${SOCKET_USER_PREFIX}${data.userId}`).emit('sesion_cerrada', data);
        io.emit('usuario_inactivo', data);
    });

    // 8. Cuando se actualiza un producto (suspende/activa)
    eventBus.onEvent('producto:actualizado', (data) => {
        io.emit('producto_actualizado', data);
    });

    // 9. Cuando se actualiza la foto de perfil de un usuario
    eventBus.onEvent('usuario:foto_actualizada', (data) => {
        io.emit('usuario_foto_actualizada', data);
    });

    // Pagos que liberan la mesa atendida
    eventBus.onEvent('pago:procesado', (data) => {
        mesasTracker.liberarMesa(data.mesaId);
        io.emit('pago_procesado', data);
    });

    eventBus.onEvent('pago:confirmado', (data) => {
        mesasTracker.liberarMesa(data.mesaId);
        io.emit('pago_confirmado', data);
    });

    // ==========================================
    // CONEXIONES DE CLIENTES
    // ==========================================

    io.on('connection', (socket: Socket) => {
        console.log(`🔌 Cliente conectado: ${socket.id} desde ${socket.handshake.headers.origin}`);

        socket.emit('welcome', {
            status: 'connected',
            service: 'Restaurante La Palma Sola WebSocket',
            socketId: socket.id,
            message: 'Conexión WebSocket establecida correctamente.',
            timestamp: new Date().toISOString()
        });

        // Estado actual de mesas atendidas y en captura
        socket.emit('mesas_atendidas_actualizadas', mesasTracker.listarAtendidas());
        socket.emit('mesas_en_captura_actualizadas', mesasTracker.listarCaptura());

        socket.on('obtener_mesas_atendidas', () => {
            socket.emit('mesas_atendidas_actualizadas', mesasTracker.listarAtendidas());
        });

        socket.on('obtener_mesas_en_captura', () => {
            socket.emit('mesas_en_captura_actualizadas', mesasTracker.listarCaptura());
        });

        socket.on('mesa:iniciar_captura', (
            data: { mesaId: number },
            acknowledge?: (response: { ok: boolean; meseroNombre?: string }) => void
        ) => {
            const user = getSocketUser(socket);
            const mesaId = Number(data?.mesaId);
            if (!user || !mesaId) {
                acknowledge?.({ ok: false });
                return;
            }
            acknowledge?.(mesasTracker.iniciarCaptura(user, mesaId, socket.id));
        });

        socket.on('mesa:terminar_captura', (data: { mesaId: number }) => {
            const mesaId = Number(data?.mesaId);
            if (!mesaId) return;
            mesasTracker.terminarCaptura(mesaId, socket.id);
        });

        socket.on('mesa:iniciar_atencion', (data: { mesaId: number }) => {
            const user = getSocketUser(socket);
            const mesaId = Number(data?.mesaId);
            if (!user || !mesaId) return;
            mesasTracker.iniciarAtencion(user, mesaId, socket.id);
        });

        socket.on('mesa:terminar_atencion', (data: { mesaId: number }) => {
            const mesaId = Number(data?.mesaId);
            if (!mesaId) return;
            mesasTracker.terminarAtencion(mesaId, socket.id);
        });

        // Unirse a sala por rol verificado en el token (nunca por payload del cliente)
        socket.on('unirse_sala', () => {
            const tokenUser = socket.data.user as JwtUserPayload | undefined;
            if (!tokenUser) return;

            socket.join(tokenUser.rol);
            socket.join(`${SOCKET_USER_PREFIX}${tokenUser.id}`);
            console.log(`  └─ ${socket.id} unido a sala: ${tokenUser.rol} y ${SOCKET_USER_PREFIX}${tokenUser.id}`);
        });

        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
            mesasTracker.liberarPorSocket(socket.id);
        });
    });

    return io;
}

const getSocketUser = (socket: Socket): JwtUserPayload | undefined =>
    socket.data.user as JwtUserPayload | undefined;

type ItemEstadoData = DomainEvents['item:estado_cambiado'];

/** Notifica al área y a los meseros responsables/ayudantes cuando un item está listo. */
function notificarItemListo(io: SocketIOServer, data: ItemEstadoData, salaArea: string): void {
    io.to(salaArea).emit('item_listo_area', {
        pedido_id: data.pedidoId,
        item_id: data.itemId,
        nombre: data.productoNombre,
        area: data.area,
        mesa_numero: data.mesaNumero
    });

    const meseroResponsableId = Number(data.mesero_responsable_id ?? data.mesero_id) || null;
    const meseroAyudanteId = Number(data.mesero_id) || null;
    const destinatarios = Array.from(new Set(
        [meseroResponsableId, meseroAyudanteId].filter((id): id is number => id !== null)
    ));

    for (const meseroId of destinatarios) {
        io.to(`${SOCKET_USER_PREFIX}${meseroId}`).emit('item_listo', {
            pedido_id: data.pedidoId,
            item_id: data.itemId,
            nombre: data.productoNombre,
            area: data.area,
            mesa_numero: data.mesaNumero,
            destinatario_id: meseroId,
            es_responsable: meseroId === meseroResponsableId,
            mesero_responsable_id: meseroResponsableId,
            mesero_responsable_nombre: data.mesero_responsable_nombre,
            mesero_ayudante_id: meseroAyudanteId !== meseroResponsableId ? meseroAyudanteId : null,
            mesero_ayudante_nombre: data.mesero_ayudante_nombre
        });
    }
}
