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

        if (data.estado === 'listo') {
            // Notificar al área de cocina/bar correspondiente
            const salaArea = data.area === 'cocina' ? 'cocinero' : 'barman';
            io.to(salaArea).emit('item_listo_area', {
                pedido_id: data.pedidoId,
                item_id: data.itemId,
                nombre: data.productoNombre,
                area: data.area,
                mesa_numero: data.mesaNumero
            });
            console.log(`📡 Notificación enviada al área ${salaArea}`);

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
        }

        console.log('📡 Emitiendo item_estado_actualizado a todos los clientes');
        io.emit('item_estado_actualizado', data);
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

        // Desconexión
        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
        });
    });

    return io;
}