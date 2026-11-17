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
import { ConfiguracionController } from '@/controllers/configuracion';
import { ConfiguracionService } from '@/services/configuracion.service';
import { ConfiguracionRepository } from '@/repositories/ConfiguracionRepository';
import { AlmacenRepository } from '@/repositories/AlmacenRepository';
import { AlmacenService } from '@/services/almacen.service';
import { AlmacenController } from '@/controllers/almacen';
import { ProductosController } from '@/controllers/productos';
import { ProductosService } from '@/services/productos.service';
import { ProductosRepository } from '@/repositories/ProductosRepository';
import { CuentasRepository } from '@/repositories/CuentasRepository';
import { CuentasService } from '@/services/cuentas.service';
import { CuentasController } from '@/controllers/cuentas';
import { AuthRepository } from '@/repositories/AuthRepository';
import { AuthService } from '@/services/auth.service';
import { AuthController } from '@/controllers/auth';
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
    // Repositorio portable: el SQL es compatible con ambos motores
    readonly configuracionRepository = new ConfiguracionRepository();
    readonly almacenRepository = new AlmacenRepository();
    readonly productosRepository = new ProductosRepository();
    readonly cuentasRepository = new CuentasRepository();
    readonly authRepository = new AuthRepository();

    // 2. Capa de Servicios de Aplicación (Inyección de Repositorios)
    readonly mesasService = new MesasService(this.mesasRepository);
    readonly pedidosService = new PedidosService(this.pedidosRepository, this.mesasRepository);
    readonly pagosService = new PagosService(this.pagosRepository);
    readonly inventarioService = new InventarioService(this.inventarioRepository);
    readonly ventasService = new VentasService(this.ventasRepository);
    readonly configuracionService = new ConfiguracionService(this.configuracionRepository);
    readonly almacenService = new AlmacenService(this.almacenRepository);
    readonly productosService = new ProductosService(this.productosRepository);
    readonly cuentasService = new CuentasService(this.cuentasRepository);
    readonly authService = new AuthService(this.authRepository);

    // 3. Capa de Controladores (Inyección de Servicios)
    readonly mesasController = new MesasController(this.mesasService);
    readonly pedidosController = new PedidosController(this.pedidosService);
    readonly pagosController = new PagosController(this.pagosService);
    readonly inventarioController = new InventarioController(this.inventarioService);
    readonly ventasController = new VentasController(this.ventasService);
    readonly reportesController = new ReportesController(this.reportesRepository);
    readonly configuracionController = new ConfiguracionController(this.configuracionService);
    readonly almacenController = new AlmacenController(this.almacenService);
    readonly productosController = new ProductosController(this.productosService);
    readonly cuentasController = new CuentasController(this.cuentasService);
    readonly authController = new AuthController(this.authService);
}

export const container = new DIContainer();

