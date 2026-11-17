import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { eventBus } from '../core/events/eventBus.js';
import { verificarTokenPayload, JwtUserPayload } from '../middleware/auth.js';

export function setupSockets(httpServer: HttpServer): SocketIOServer {
    const localIP = process.env.LOCAL_IP || 'localhost';

    const io = new SocketIOServer(httpServer, {
        // Ruta exclusiva para Socket.IO
        path: '/ws',

        cors: {
            origin: function (origin, callback) {
                // Permitir cualquier origen durante desarrollo
                const allowedOrigins = [
                    'http://localhost:5173',
                    'http://localhost:5174',
                    'http://localhost:3000',
                    `http://${localIP}:3000`,
                    null // Permitir conexiones sin origen (apps móviles, etc.)
                ];

                // Permitir cualquier IP local (192.168.x.x, 10.x.x.x, 172.16.x.x)
                if (!origin) {
                    callback(null, true);
                } else if (allowedOrigins.includes(origin)) {
                    callback(null, true);
                } else if (origin.match(/^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/)) {
                    callback(null, true);
                } else {
                    callback(new Error('No permitido por CORS'));
                }
            },
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    // ==========================================
    // AUTENTICACIÓN DE CONEXIONES WEBSOCKET
    // ==========================================
    io.use(async (socket, next) => {
        try {
            const authToken = socket.handshake.auth?.token;
            const headerToken = socket.handshake.headers?.authorization;
            const queryToken = socket.handshake.query?.token;
            // La cookie httpOnly 'token' es la vía principal de autenticación
            const cookieHeader = socket.handshake.headers?.cookie || '';
            const cookieMatch = cookieHeader.match(/(?:^|;\s*)token=([^;]+)/);
            const cookieToken = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;
            const token = (typeof authToken === 'string' && authToken)
                || (typeof headerToken === 'string' && headerToken.replace(/^Bearer\s+/i, ''))
                || cookieToken
                || (typeof queryToken === 'string' && queryToken)
                || null;

            if (!token) {
                return next(new Error('Autenticación requerida'));
            }

            const payload = await verificarTokenPayload(token);
            if (!payload) {
                return next(new Error('Token inválido o sesión expirada'));
            }

            socket.data.user = payload;
            next();
        } catch (err) {
            next(new Error('Error de autenticación'));
        }
    });

    // ==========================================
    // SUSCRIPCIÓN AL BUS DE EVENTOS DE DOMINIO
    // ==========================================

    // 1. Cuando se crea una nueva comanda
    eventBus.onEvent('pedido:creado', ({ pedido }) => {
        const itemsCocina = pedido.items?.filter(
            (i: any) => i.area === 'cocina'
        ) || [];

        const itemsBar = pedido.items?.filter(
            (i: any) => i.area === 'bar'
        ) || [];

        // Enviar comanda a cocina
        if (itemsCocina.length > 0) {
            io.to('cocinero').emit('comanda_cocina', {
                pedido_id: pedido.id,
                mesa_numero: pedido.mesa_numero,
                mesero_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
                mesero_responsable_id: pedido.mesa_mesero_id ?? pedido.mesero_id,
                mesero_responsable_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
                mesero_ayudante_nombre: pedido.mesero_id !== (pedido.mesa_mesero_id ?? pedido.mesero_id)
                    ? pedido.mesero_nombre
                    : null,
                items: itemsCocina,
                hora: pedido.fecha_creacion
            });
        }

        // Enviar comanda a bar
        if (itemsBar.length > 0) {
            io.to('barman').emit('comanda_bar', {
                pedido_id: pedido.id,
                mesa_numero: pedido.mesa_numero,
                mesero_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
                mesero_responsable_id: pedido.mesa_mesero_id ?? pedido.mesero_id,
                mesero_responsable_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
                mesero_ayudante_nombre: pedido.mesero_id !== (pedido.mesa_mesero_id ?? pedido.mesero_id)
                    ? pedido.mesero_nombre
                    : null,
                items: itemsBar,
                hora: pedido.fecha_creacion
            });
        }

        // Notificar a meseros
        io.to('mesero').emit('comanda_creada', pedido);

        // Notificar a administradores
        io.to('administrador').emit('comanda_creada', pedido);
    });

    // 2. Cuando cambia el estado de un item
    eventBus.onEvent('item:estado_cambiado', (data: any) => {
        console.log('📡 Evento item:estado_cambiado recibido:', data);
        console.log('📡 mesero_id:', data.mesero_id);
        console.log('📡 Todos los rooms disponibles:', Array.from(io.sockets.adapter.rooms.keys()));

        // Siempre notificar al área de cocina/bar correspondiente para mantener su vista actualizada
        const salaArea = data.area === 'cocina' ? 'cocinero' : 'barman';
        io.to(salaArea).emit('item_estado_cambiado_area', data);
        console.log(`📡 Notificación enviada al área ${salaArea} para actualización local`);

        if (data.estado === 'listo') {
            // Notificación específica para cuando sale a barra
            io.to(salaArea).emit('item_listo_area', {
                pedido_id: data.pedidoId,
                item_id: data.itemId,
                nombre: data.productoNombre,
                area: data.area,
                mesa_numero: data.mesaNumero
            });
            console.log(`📡 Notificación de listo enviada al área ${salaArea}`);

            const meseroResponsableId = Number(data.mesero_responsable_id ?? data.mesero_id) || null;
            const meseroAyudanteId = Number(data.mesero_id) || null;
            const destinatarios = Array.from(new Set(
                [meseroResponsableId, meseroAyudanteId].filter((id): id is number => id !== null)
            ));

            for (const meseroId of destinatarios) {
                const esResponsable = meseroId === meseroResponsableId;
                io.to(`user_${meseroId}`).emit('item_listo', {
                    pedido_id: data.pedidoId,
                    item_id: data.itemId,
                    nombre: data.productoNombre,
                    area: data.area,
                    mesa_numero: data.mesaNumero,
                    destinatario_id: meseroId,
                    es_responsable: esResponsable,
                    mesero_responsable_id: meseroResponsableId,
                    mesero_responsable_nombre: data.mesero_responsable_nombre,
                    mesero_ayudante_id: meseroAyudanteId !== meseroResponsableId ? meseroAyudanteId : null,
                    mesero_ayudante_nombre: data.mesero_ayudante_nombre
                });
            }

            // Notifica a administradores y meseros para actualizar la barra de pase
            console.log('📡 Emitiendo item_estado_actualizado a todos los clientes (estado: listo)');
            io.emit('item_estado_actualizado', data);
        } else if (data.estado === 'entregado') {
            console.log('📡 Emitiendo item_estado_actualizado a todos los clientes (estado: entregado)');
            io.emit('item_estado_actualizado', data);
        } else if (data.estado === 'servido') {
            // Notificar a todos cuando el platillo pasa a 'servido' (Sirviendo en cocina)
            console.log('📡 Emitiendo item_estado_actualizado a todos los clientes (estado: servido)');
            io.emit('item_estado_actualizado', data);
        } else if (data.estado === 'en_preparacion') {
            // Notificar a todos cuando el platillo inicia preparación
            console.log('📡 Emitiendo item_estado_actualizado a todos los clientes (estado: en_preparacion)');
            io.emit('item_estado_actualizado', data);
        } else {
            console.log(`📡 Estado ${data.estado} procesado`);
            io.emit('item_estado_actualizado', data);
        }
    });

    // Cuando se elimina un item de un pedido antes de prepararlo
    eventBus.onEvent('item:eliminado', (data: any) => {
        console.log('📡 Evento item:eliminado emitido por socket:', data);
        const salaArea = data.area === 'cocina' ? 'cocinero' : 'barman';
        io.to(salaArea).emit('item_eliminado', data);
        io.emit('item_estado_actualizado', { ...data, estado: 'eliminado' });
        io.emit('comanda_creada', data);
    });

    // Cuando se cambia un item de un pedido por otro platillo
    eventBus.onEvent('item:cambiado', (data: any) => {
        console.log('🔄 Evento item:cambiado emitido por socket:', data);
        const salaArea = data.area === 'cocina' ? 'cocinero' : 'barman';
        io.to(salaArea).emit('item_cambiado', data);
        io.emit('item_estado_actualizado', { ...data, estado: 'cambiado' });
        io.emit('comanda_creada', data);
    });

    // 3. Cuando cambia el estado de una mesa
    eventBus.onEvent('mesa:estado_cambiado', (data: any) => {
        io.emit('estado_mesa_actualizado', data);
    });

    // 4. Cuando se procesa un pago pendiente
    eventBus.onEvent('pago:pendiente', (data: any) => {
        io.emit('pago_pendiente', data);
    });

    // 7. Cuando un usuario es desactivado o eliminado por el administrador
    eventBus.onEvent('usuario:desactivado', (data: { userId: number; motivo?: string }) => {
        console.log(`Cerrando sesión forzosa por WebSockets para usuario ${data.userId}: ${data.motivo}`);
        console.log(`Sala objetivo: user_${data.userId}`);
        console.log(`Rooms disponibles:`, Array.from(io.sockets.adapter.rooms.keys()));
        const room = io.sockets.adapter.rooms.get(`user_${data.userId}`);
        console.log(`Sala user_${data.userId} existe:`, !!room);
        console.log(`Clientes en sala:`, room ? Array.from(room) : 'Ninguno');
        io.to(`user_${data.userId}`).emit('sesion_cerrada', data);
        io.emit('usuario_inactivo', data);
    });

    // 8. Cuando se actualiza un producto (suspende/activa)
    eventBus.onEvent('producto:actualizado', (data: any) => {
        console.log('Evento producto:actualizado recibido:', data);
        io.emit('producto_actualizado', data);
    });

    // 9. Cuando se actualiza la foto de perfil de un usuario
    eventBus.onEvent('usuario:foto_actualizada', (data: any) => {
        console.log('Evento usuario:foto_actualizada recibido:', data);
        io.emit('usuario_foto_actualizada', data);
    });

    // ==========================================
    // ==========================================
    // CONTROL DE MESAS ATENDIDAS EN TIEMPO REAL
    // ==========================================
    interface MesaAtendidaInfo {
        mesaId: number;
        meseroId: number;
        meseroNombre: string;
        socketId: string;
        iniciadoEn: string;
    }

    const mesasAtendidas = new Map<number, MesaAtendidaInfo>();
    const mesasEnCaptura = new Map<number, MesaAtendidaInfo>();

    const obtenerEstadoMesas = (mesas: Map<number, MesaAtendidaInfo>) =>
        Array.from(mesas.values()).map(m => ({
            mesaId: m.mesaId,
            meseroId: m.meseroId,
            meseroNombre: m.meseroNombre,
            iniciadoEn: m.iniciadoEn
        }));

    const emitirMesasAtendidas = () => {
        const lista = obtenerEstadoMesas(mesasAtendidas);
        io.emit('mesas_atendidas_actualizadas', lista);
    };

    const emitirMesasEnCaptura = () => {
        io.emit('mesas_en_captura_actualizadas', obtenerEstadoMesas(mesasEnCaptura));
    };

    const liberarMesaAtendida = (mesaId?: number) => {
        if (mesaId && mesasAtendidas.delete(Number(mesaId))) {
            emitirMesasAtendidas();
        }
    };

    eventBus.onEvent('pago:procesado', (data: any) => {
        liberarMesaAtendida(data?.mesaId);
        io.emit('pago_procesado', data);
    });

    eventBus.onEvent('pago:confirmado', (data: any) => {
        liberarMesaAtendida(data?.mesaId);
        io.emit('pago_confirmado', data);
    });

    // ==========================================
    // CONEXIONES DE CLIENTES
    // ==========================================

    io.on('connection', (socket: Socket) => {
        console.log(`🔌 Cliente conectado: ${socket.id} desde ${socket.handshake.headers.origin}`);

        // Mensaje de bienvenida
        socket.emit('welcome', {
            status: 'connected',
            service: 'Restaurante La Palma Sola WebSocket',
            socketId: socket.id,
            message: 'Conexión WebSocket establecida correctamente.',
            timestamp: new Date().toISOString()
        });

        // Enviar estado actual de mesas que están siendo atendidas
        socket.emit('mesas_atendidas_actualizadas', Array.from(mesasAtendidas.values()).map(m => ({
            mesaId: m.mesaId,
            meseroId: m.meseroId,
            meseroNombre: m.meseroNombre,
            iniciadoEn: m.iniciadoEn
        })));
        socket.emit('mesas_en_captura_actualizadas', obtenerEstadoMesas(mesasEnCaptura));

        // Solicitar lista activa de mesas atendidas
        socket.on('obtener_mesas_atendidas', () => {
            socket.emit('mesas_atendidas_actualizadas', Array.from(mesasAtendidas.values()).map(m => ({
                mesaId: m.mesaId,
                meseroId: m.meseroId,
                meseroNombre: m.meseroNombre,
                iniciadoEn: m.iniciadoEn
            })));
        });

        socket.on('obtener_mesas_en_captura', () => {
            socket.emit('mesas_en_captura_actualizadas', obtenerEstadoMesas(mesasEnCaptura));
        });

        socket.on('mesa:iniciar_captura', (
            data: { mesaId: number },
            acknowledge?: (response: { ok: boolean; meseroNombre?: string }) => void
        ) => {
            const user = socket.data.user as JwtUserPayload | undefined;
            if (!user || !data || !Number(data.mesaId)) {
                acknowledge?.({ ok: false });
                return;
            }

            const mesaId = Number(data.mesaId);
            const capturaActual = mesasEnCaptura.get(mesaId);
            if (capturaActual && capturaActual.socketId !== socket.id) {
                acknowledge?.({ ok: false, meseroNombre: capturaActual.meseroNombre });
                return;
            }

            mesasEnCaptura.set(mesaId, {
                mesaId,
                meseroId: user.id,
                meseroNombre: user.nombre,
                socketId: socket.id,
                iniciadoEn: new Date().toISOString()
            });
            emitirMesasEnCaptura();
            acknowledge?.({ ok: true });
        });

        socket.on('mesa:terminar_captura', (data: { mesaId: number }) => {
            if (!data || !data.mesaId) return;
            const mesaId = Number(data.mesaId);
            if (mesasEnCaptura.get(mesaId)?.socketId === socket.id) {
                mesasEnCaptura.delete(mesaId);
                emitirMesasEnCaptura();
            }
        });

        // El primer mesero que registra un pedido queda como responsable de la mesa.
        socket.on('mesa:iniciar_atencion', (data: { mesaId: number }) => {
            const user = socket.data.user as JwtUserPayload | undefined;
            if (!user || !data || !data.mesaId) return;
            const mesaId = Number(data.mesaId);
            if (!mesasAtendidas.has(mesaId)) {
                console.log(`Mesero "${user.nombre}" (#${user.id}) quedó como responsable de la Mesa #${mesaId}`);
                mesasAtendidas.set(mesaId, {
                    mesaId,
                    meseroId: user.id,
                    meseroNombre: user.nombre,
                    socketId: socket.id,
                    iniciadoEn: new Date().toISOString()
                });

                emitirMesasAtendidas();
            }
        });

        // Un mesero sale de la comanda o termina el pedido
        socket.on('mesa:terminar_atencion', (data: { mesaId: number }) => {
            if (!data || !data.mesaId) return;
            const mesaId = Number(data.mesaId);
            if (mesasAtendidas.get(mesaId)?.socketId === socket.id) {
                console.log(`Mesa #${mesaId} liberada de atención`);
                mesasAtendidas.delete(mesaId);
                emitirMesasAtendidas();
            }
        });

        // Unirse a una sala según el rol
        // ✅ FIX: El rol se toma del token JWT verificado, no del payload declarado por el cliente
        socket.on('unirse_sala', (_data?: unknown) => {
            const tokenUser = socket.data.user;
            if (!tokenUser) return;

            const rol = tokenUser.rol;
            const userId = tokenUser.id;

            // Unirse a sala por rol verificado en el token
            socket.join(rol);
            socket.join(`user_${userId}`);
            console.log(`  └─ ${socket.id} unido a sala: ${rol} y user_${userId}`);
        });

        // La responsabilidad de la mesa permanece hasta que se liquide la cuenta.
        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
            let huboCapturas = false;
            for (const [mesaId, info] of mesasEnCaptura.entries()) {
                if (info.socketId === socket.id) {
                    mesasEnCaptura.delete(mesaId);
                    huboCapturas = true;
                }
            }
            if (huboCapturas) {
                emitirMesasEnCaptura();
            }
        });
    });

    return io;
}
