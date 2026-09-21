import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';
import { eventBus } from '../core/events/eventBus.js';

export function setupSockets(httpServer: HttpServer): SocketIOServer {
    const io = new SocketIOServer(httpServer, {
        cors: {
            origin: [
                'http://localhost:5173',
                'http://localhost:5174',
                'http://localhost:3000',
                'http://192.168.1.9:3000',  // Red local actual
                'http://192.168.1.15:3000',  // Red local (LAN)
                'http://26.197.133.80:3000', // Red Hamachi
            ],
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    // ==========================================
    // SUSCRIPCIÓN AL BUS DE EVENTOS DE DOMINIO
    // ==========================================
    
    // 1. Cuando se crea una nueva comanda: enrutar automáticamente a cocina y bar
    eventBus.onEvent('pedido:creado', ({ pedido }) => {
        const itemsCocina = pedido.items?.filter((i: any) => i.area === 'cocina') || [];
        const itemsBar = pedido.items?.filter((i: any) => i.area === 'bar') || [];

        if (itemsCocina.length > 0) {
            io.to('cocinero').emit('comanda_cocina', {
                pedido_id: pedido.id,
                mesa_numero: pedido.mesa_numero,
                mesero_nombre: pedido.mesero_nombre,
                items: itemsCocina,
                hora: pedido.fecha_creacion
            });
        }

        if (itemsBar.length > 0) {
            io.to('barman').emit('comanda_bar', {
                pedido_id: pedido.id,
                mesa_numero: pedido.mesa_numero,
                mesero_nombre: pedido.mesero_nombre,
                items: itemsBar,
                hora: pedido.fecha_creacion
            });
        }

        // Notificar a meseros y administradores
        io.to('mesero').emit('comanda_creada', pedido);
        io.to('administrador').emit('comanda_creada', pedido);
    });

    // 2. Cuando cambia el estado de un item (ej: marcado como listo en KDS o BDS)
    eventBus.onEvent('item:estado_cambiado', (data) => {
        if (data.estado === 'listo') {
            io.to('mesero').emit('item_listo', {
                pedido_id: data.pedidoId,
                item_id: data.itemId,
                nombre: data.productoNombre,
                area: data.area,
                mesa_numero: data.mesaNumero
            });
        }

        io.emit('item_estado_actualizado', data);
    });

    // 3. Cuando cambia el estado de una mesa (disponible, en_proceso, etc.)
    eventBus.onEvent('mesa:estado_cambiado', (data) => {
        io.emit('estado_mesa_actualizado', data);
    });

    // 4. Cuando se procesa un pago
    eventBus.onEvent('pago:procesado', (data) => {
        io.emit('pago_procesado', data);
    });

    // 5. Cuando se confirma un pago por el cajero
    eventBus.onEvent('pago:confirmado', (data) => {
        io.emit('pago_confirmado', data);
    });

    // 6. Cuando se procesa un pago pendiente por el mesero
    eventBus.onEvent('pago:pendiente', (data) => {
        io.emit('pago_pendiente', data);
    });

    // ==========================================
    // CONEXIONES DE CLIENTES (WebSockets)
    // ==========================================
    io.on('connection', (socket: Socket) => {
        console.log(`🔌 Cliente conectado: ${socket.id}`);

        socket.on('unirse_sala', (rol: string) => {
            socket.join(rol);
            console.log(`  └─ ${socket.id} unido a sala: ${rol}`);
        });

        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
        });
    });

    return io;
}
