import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { eventBus } from '../core/events/eventBus.js';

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
                mesero_nombre: pedido.mesero_nombre,
                items: itemsCocina,
                hora: pedido.fecha_creacion
            });
        }

        // Enviar comanda a bar
        if (itemsBar.length > 0) {
            io.to('barman').emit('comanda_bar', {
                pedido_id: pedido.id,
                mesa_numero: pedido.mesa_numero,
                mesero_nombre: pedido.mesero_nombre,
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

            // Notificar específicamente al mesero que creó el pedido
            if (data.mesero_id) {
                const userRoom = `user_${data.mesero_id}`;
                console.log(`📡 Intentando notificar al mesero específico: ${userRoom}`);
                const room = io.sockets.adapter.rooms.get(userRoom);
                console.log(`📡 Sala ${userRoom} tiene ${room?.size || 0} clientes conectados`);
                
                // Listar clientes conectados en esa sala
                if (room && room.size > 0) {
                    const socketsInRoom = io.sockets.adapter.rooms.get(userRoom);
                    console.log(`📡 Clientes en sala ${userRoom}:`, Array.from(socketsInRoom || []));
                }
                
                io.to(userRoom).emit('item_listo', {
                    pedido_id: data.pedidoId,
                    item_id: data.itemId,
                    nombre: data.productoNombre,
                    area: data.area,
                    mesa_numero: data.mesaNumero
                });
                console.log(`📡 Notificación enviada al mesero específico: ${userRoom}`);
            } else {
                console.log(`⚠️ No hay mesero_id en el evento, no se puede notificar al mesero específico`);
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

    // 3. Cuando cambia el estado de una mesa
    eventBus.onEvent('mesa:estado_cambiado', (data: any) => {
        io.emit('estado_mesa_actualizado', data);
    });

    // 4. Cuando se procesa un pago
    eventBus.onEvent('pago:procesado', (data: any) => {
        io.emit('pago_procesado', data);
    });

    // 5. Cuando se confirma un pago
    eventBus.onEvent('pago:confirmado', (data: any) => {
        io.emit('pago_confirmado', data);
    });

    // 6. Cuando se procesa un pago pendiente
    eventBus.onEvent('pago:pendiente', (data: any) => {
        io.emit('pago_pendiente', data);
    });

    // 7. Cuando un usuario es desactivado o eliminado por el administrador
    eventBus.onEvent('usuario:desactivado', (data: { userId: number; motivo?: string }) => {
        console.log(`🔒 Cerrando sesión forzosa por WebSockets para usuario ${data.userId}: ${data.motivo}`);
        io.to(`user_${data.userId}`).emit('sesion_cerrada', data);
        io.emit('usuario_inactivo', data);
    });

    // 8. Cuando se actualiza un producto (suspende/activa)
    eventBus.onEvent('producto:actualizado', (data: any) => {
        console.log('📡 Evento producto:actualizado recibido:', data);
        io.emit('producto_actualizado', data);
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

    const emitirMesasAtendidas = () => {
        const lista = Array.from(mesasAtendidas.values()).map(m => ({
            mesaId: m.mesaId,
            meseroId: m.meseroId,
            meseroNombre: m.meseroNombre,
            iniciadoEn: m.iniciadoEn
        }));
        io.emit('mesas_atendidas_actualizadas', lista);
    };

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

        // Solicitar lista activa de mesas atendidas
        socket.on('obtener_mesas_atendidas', () => {
            socket.emit('mesas_atendidas_actualizadas', Array.from(mesasAtendidas.values()).map(m => ({
                mesaId: m.mesaId,
                meseroId: m.meseroId,
                meseroNombre: m.meseroNombre,
                iniciadoEn: m.iniciadoEn
            })));
        });

        // Un mesero entra a la comanda de una mesa
        socket.on('mesa:iniciar_atencion', (data: { mesaId: number; meseroId: number; meseroNombre: string }) => {
            if (!data || !data.mesaId) return;
            const mesaId = Number(data.mesaId);
            console.log(`🔒 Mesero "${data.meseroNombre}" (#${data.meseroId}) comenzó a atender la Mesa #${mesaId}`);
            
            mesasAtendidas.set(mesaId, {
                mesaId,
                meseroId: Number(data.meseroId),
                meseroNombre: data.meseroNombre || 'Mesero',
                socketId: socket.id,
                iniciadoEn: new Date().toISOString()
            });

            emitirMesasAtendidas();
        });

        // Un mesero sale de la comanda o termina el pedido
        socket.on('mesa:terminar_atencion', (data: { mesaId: number }) => {
            if (!data || !data.mesaId) return;
            const mesaId = Number(data.mesaId);
            if (mesasAtendidas.has(mesaId)) {
                console.log(`🔓 Mesa #${mesaId} liberada de atención`);
                mesasAtendidas.delete(mesaId);
                emitirMesasAtendidas();
            }
        });

        // Unirse a una sala según el rol
        socket.on('unirse_sala', (data: { rol: string; userId?: number }) => {
            const { rol, userId } = data;
            
            // Unirse a sala por rol
            socket.join(rol);
            
            // Si hay userId, unirse también a sala específica del usuario
            if (userId) {
                socket.join(`user_${userId}`);
                console.log(`  └─ ${socket.id} unido a sala: ${rol} y user_${userId}`);
            } else {
                console.log(`  └─ ${socket.id} unido a sala: ${rol}`);
            }
        });

        // Desconexión: liberar todas las mesas que este socket estaba atendiendo
        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
            let huboCambios = false;
            for (const [mesaId, info] of mesasAtendidas.entries()) {
                if (info.socketId === socket.id) {
                    console.log(`🔓 Liberando Mesa #${mesaId} por desconexión de socket ${socket.id}`);
                    mesasAtendidas.delete(mesaId);
                    huboCambios = true;
                }
            }
            if (huboCambios) {
                emitirMesasAtendidas();
            }
        });
    });

    return io;
}