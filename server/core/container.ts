import { MySqlMesasRepository } from '@/repositories/mysql/MySqlMesasRepository';
import { MySqlPedidosRepository } from '@/repositories/mysql/MySqlPedidosRepository';
import { MySqlPagosRepository } from '@/repositories/mysql/MySqlPagosRepository';
import { MySqlInventarioRepository } from '@/repositories/mysql/MySqlInventarioRepository';
import { MySqlVentasRepository } from '@/repositories/mysql/MySqlVentasRepository';
import { MySqlReportesRepository } from '@/repositories/mysql/MySqlReportesRepository';
import { SqliteMesasRepository } from '@/repositories/sqlite/SqliteMesasRepository';
import { SqlitePedidosRepository } from '@/repositories/sqlite/SqlitePedidosRepository';
import { SqlitePagosRepository } from '@/repositories/sqlite/SqlitePagosRepository';
import { SqliteInventarioRepository } from '@/repositories/sqlite/SqliteInventarioRepository';
import { SqliteVentasRepository } from '@/repositories/sqlite/SqliteVentasRepository';
import { SqliteReportesRepository } from '@/repositories/sqlite/SqliteReportesRepository';

import { MesasService } from '@/services/mesas.service';
import { PedidosService } from '@/services/pedidos.service';
import { PagosService } from '@/services/pagos.service';
import { InventarioService } from '@/services/inventario.service';
import { VentasService } from '@/services/ventas.service';

import { MesasController } from '@/controllers/mesas';
import { PedidosController } from '@/controllers/pedidos';
import { PagosController } from '@/controllers/pagos';
import { InventarioController } from '@/controllers/inventario';
import { VentasController } from '@/controllers/ventas';
import { ReportesController } from '@/controllers/reportes';
import { isSqlite } from '../config/db.js';

/**
 * Contenedor de Inversión de Control (IoC) y Dependency Injection (DI)
 * Ensambla el grafo de dependencias de la aplicación (Repositorios -> Servicios -> Controladores).
 */
export class DIContainer {
    // Fuente única de verdad: el mismo flag que usa config/db.ts
    readonly useSqlite = isSqlite();

    // 1. Repositorios de Infraestructura
    readonly mesasRepository = this.useSqlite ? new SqliteMesasRepository() : new MySqlMesasRepository();
    readonly pedidosRepository = this.useSqlite ? new SqlitePedidosRepository() : new MySqlPedidosRepository();
    readonly pagosRepository = this.useSqlite ? new SqlitePagosRepository() : new MySqlPagosRepository();
    readonly inventarioRepository = this.useSqlite ? new SqliteInventarioRepository() : new MySqlInventarioRepository();
    readonly ventasRepository = this.useSqlite ? new SqliteVentasRepository() : new MySqlVentasRepository();
    readonly reportesRepository = this.useSqlite ? new SqliteReportesRepository() : new MySqlReportesRepository();

    // 2. Capa de Servicios de Aplicación (Inyección de Repositorios)
    readonly mesasService = new MesasService(this.mesasRepository);
    readonly pedidosService = new PedidosService(this.pedidosRepository, this.mesasRepository);
    readonly pagosService = new PagosService(this.pagosRepository);
    readonly inventarioService = new InventarioService(this.inventarioRepository);
    readonly ventasService = new VentasService(this.ventasRepository);

    // 3. Capa de Controladores (Inyección de Servicios)
    readonly mesasController = new MesasController(this.mesasService);
    readonly pedidosController = new PedidosController(this.pedidosService);
    readonly pagosController = new PagosController(this.pagosService);
    readonly inventarioController = new InventarioController(this.inventarioService);
    readonly ventasController = new VentasController(this.ventasService);
    readonly reportesController = new ReportesController(this.reportesRepository);
}

export const container = new DIContainer();

