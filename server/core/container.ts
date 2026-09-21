import { MySqlMesasRepository } from '@/repositories/mysql/MySqlMesasRepository';
import { MySqlPedidosRepository } from '@/repositories/mysql/MySqlPedidosRepository';
import { MySqlPagosRepository } from '@/repositories/mysql/MySqlPagosRepository';
import { SqlitePagosRepository } from '@/repositories/sqlite/SqlitePagosRepository';

import { MesasService } from '@/services/mesas.service';
import { PedidosService } from '@/services/pedidos.service';
import { PagosService } from '@/services/pagos.service';

import { MesasController } from '@/controllers/mesas';
import { PedidosController } from '@/controllers/pedidos';
import { PagosController } from '@/controllers/pagos';

/**
 * Contenedor de Inversión de Control (IoC) y Dependency Injection (DI)
 * Ensambla el grafo de dependencias de la aplicación (Repositorios -> Servicios -> Controladores).
 */
export class DIContainer {
    // 1. Repositorios de Infraestructura
    readonly mesasRepository = new MySqlMesasRepository();
    readonly pedidosRepository = new MySqlPedidosRepository();
    
    // Usar SQLite si está activo, si no MySQL
    readonly pagosRepository = process.env.DB_CLIENT === 'sqlite' || (!process.env.NODE_ENV?.includes('production') && process.env.DB_CLIENT !== 'mysql')
        ? new SqlitePagosRepository()
        : new MySqlPagosRepository();

    // 2. Capa de Servicios de Aplicación (Inyección de Repositorios)
    readonly mesasService = new MesasService(this.mesasRepository);
    readonly pedidosService = new PedidosService(this.pedidosRepository, this.mesasRepository);
    readonly pagosService = new PagosService(this.pagosRepository);

    // 3. Capa de Controladores (Inyección de Servicios)
    readonly mesasController = new MesasController(this.mesasService);
    readonly pedidosController = new PedidosController(this.pedidosService);
    readonly pagosController = new PagosController(this.pagosService);
}

export const container = new DIContainer();
