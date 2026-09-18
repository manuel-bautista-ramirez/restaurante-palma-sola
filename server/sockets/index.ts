import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HttpServer } from 'http';

export function setupSockets(httpServer: HttpServer): SocketIOServer {
    const io = new SocketIOServer(httpServer, {
        cors: {
            origin: ['http://localhost:5173', 'http://localhost:3000'],
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    io.on('connection', (socket: Socket) => {
        console.log(`🔌 Cliente conectado: ${socket.id}`);

        socket.on('unirse_sala', (rol: string) => {
            socket.join(rol);
            console.log(`  └─ ${socket.id} unido a sala: ${rol}`);
        });

        socket.on('nueva_comanda', (data: any) => {
            const itemsCocina = data.items?.filter((i: any) => i.area === 'cocina') || [];
            const itemsBar = data.items?.filter((i: any) => i.area === 'bar') || [];

            if (itemsCocina.length > 0) {
                io.to('cocinero').emit('comanda_cocina', {
                    pedido_id: data.id,
                    mesa_numero: data.mesa_numero,
                    items: itemsCocina,
                    hora: data.fecha_creacion
                });
            }

            if (itemsBar.length > 0) {
                io.to('barman').emit('comanda_bar', {
                    pedido_id: data.id,
                    mesa_numero: data.mesa_numero,
                    items: itemsBar,
                    hora: data.fecha_creacion
                });
            }
        });

        socket.on('marcar_item_listo', (data: any) => {
            io.to('mesero').emit('item_listo', {
                pedido_id: data.pedido_id,
                item_id: data.item_id,
                nombre: data.nombre,
                area: data.area,
                mesa_numero: data.mesa_numero
            });
            console.log(`  ✅ Item listo: ${data.nombre} (Pedido #${data.pedido_id})`);
        });

        socket.on('mesa_estado_cambio', (data: any) => {
            io.emit('estado_mesa_actualizado', data);
        });

        socket.on('pago_completado', (data: any) => {
            io.emit('pago_procesado', data);
        });

        socket.on('disconnect', () => {
            console.log(`🔌 Cliente desconectado: ${socket.id}`);
        });
    });

    return io;
}
