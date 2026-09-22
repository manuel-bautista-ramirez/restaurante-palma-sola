import { MySqlMesasRepository } from '@/repositories/mysql/MySqlMesasRepository';
import { MySqlPedidosRepository } from '@/repositories/mysql/MySqlPedidosRepository';
import { MySqlPagosRepository } from '@/repositories/mysql/MySqlPagosRepository';
import { MySqlInventarioRepository } from '@/repositories/mysql/MySqlInventarioRepository';
import { SqliteMesasRepository } from '@/repositories/sqlite/SqliteMesasRepository';
import { SqlitePedidosRepository } from '@/repositories/sqlite/SqlitePedidosRepository';
import { SqlitePagosRepository } from '@/repositories/sqlite/SqlitePagosRepository';
import { SqliteInventarioRepository } from '@/repositories/sqlite/SqliteInventarioRepository';

import { MesasService } from '@/services/mesas.service';
import { PedidosService } from '@/services/pedidos.service';
import { PagosService } from '@/services/pagos.service';
import { InventarioService } from '@/services/inventario.service';

import { MesasController } from '@/controllers/mesas';
import { PedidosController } from '@/controllers/pedidos';
import { PagosController } from '@/controllers/pagos';
import { InventarioController } from '@/controllers/inventario';

/**
 * Contenedor de Inversión de Control (IoC) y Dependency Injection (DI)
 * Ensambla el grafo de dependencias de la aplicación (Repositorios -> Servicios -> Controladores).
 */
export class DIContainer {
    // Usar SQLite si está activo, si no MySQL
    readonly useSqlite = process.env.DB_CLIENT === 'sqlite' || (!process.env.NODE_ENV?.includes('production') && process.env.DB_CLIENT !== 'mysql');

    // 1. Repositorios de Infraestructura
    readonly mesasRepository = this.useSqlite ? new SqliteMesasRepository() : new MySqlMesasRepository();
    readonly pedidosRepository = this.useSqlite ? new SqlitePedidosRepository() : new MySqlPedidosRepository();
    readonly pagosRepository = this.useSqlite ? new SqlitePagosRepository() : new MySqlPagosRepository();
    readonly inventarioRepository = this.useSqlite ? new SqliteInventarioRepository() : new MySqlInventarioRepository();

    // 2. Capa de Servicios de Aplicación (Inyección de Repositorios)
    readonly mesasService = new MesasService(this.mesasRepository);
    readonly pedidosService = new PedidosService(this.pedidosRepository, this.mesasRepository);
    readonly pagosService = new PagosService(this.pagosRepository);
    readonly inventarioService = new InventarioService(this.inventarioRepository);

    // 3. Capa de Controladores (Inyección de Servicios)
    readonly mesasController = new MesasController(this.mesasService);
    readonly pedidosController = new PedidosController(this.pedidosService);
    readonly pagosController = new PagosController(this.pagosService);
    readonly inventarioController = new InventarioController(this.inventarioService);
}

export const container = new DIContainer();
