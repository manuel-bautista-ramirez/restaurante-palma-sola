import { MesasRepository } from '@/repositories/MesasRepository';
import { PedidosRepository } from '@/repositories/PedidosRepository';
import { PagosRepository } from '@/repositories/PagosRepository';
import { InventarioRepository } from '@/repositories/InventarioRepository';
import { VentasRepository } from '@/repositories/VentasRepository';
import { ReportesRepository } from '@/repositories/ReportesRepository';
import { getSqlDialect } from '@/config/sqlDialect';

import { MesasService } from '@/services/mesas.service';
import { PedidosService } from '@/services/pedidos.service';
import { PagosService } from '@/services/pagos.service';
import { InventarioService } from '@/services/inventario.service';
import { VentasService } from '@/services/ventas.service';
import { ReportesService } from '@/services/reportes.service';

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
import { PrintController } from '@/controllers/print';
import { PrintTicketService } from '@/services/printTicket.service';
import { BackupController } from '@/controllers/backup';

/**
 * Contenedor de Inversión de Control (IoC) y Dependency Injection (DI)
 * Ensambla el grafo de dependencias de la aplicación (Repositorios -> Servicios -> Controladores).
 */
export class DIContainer {
    // 1. Repositorios de Infraestructura
    // Todos son implementaciones portables: el adapter de BD normaliza
    // placeholders, IN-lists, funciones de fecha y resultados.
    // Solo Ventas/Reportes reciben un SqlDialect para fragmentos no portables.
    readonly dialect = getSqlDialect();
    readonly mesasRepository = new MesasRepository();
    readonly pedidosRepository = new PedidosRepository();
    readonly pagosRepository = new PagosRepository();
    readonly inventarioRepository = new InventarioRepository();
    readonly ventasRepository = new VentasRepository(this.dialect);
    readonly reportesRepository = new ReportesRepository(this.dialect);
    readonly configuracionRepository = new ConfiguracionRepository();
    readonly almacenRepository = new AlmacenRepository();
    readonly productosRepository = new ProductosRepository();
    readonly cuentasRepository = new CuentasRepository();
    readonly authRepository = new AuthRepository();

    // 2. Capa de Servicios de Aplicación (Inyección de Repositorios)
    readonly mesasService = new MesasService(this.mesasRepository, this.cuentasRepository);
    readonly pedidosService = new PedidosService(this.pedidosRepository, this.mesasRepository);
    readonly pagosService = new PagosService(this.pagosRepository);
    readonly inventarioService = new InventarioService(this.inventarioRepository);
    readonly ventasService = new VentasService(this.ventasRepository);
    readonly reportesService = new ReportesService(this.reportesRepository);
    readonly configuracionService = new ConfiguracionService(this.configuracionRepository);
    readonly almacenService = new AlmacenService(this.almacenRepository);
    readonly productosService = new ProductosService(this.productosRepository);
    readonly cuentasService = new CuentasService(this.cuentasRepository);
    readonly authService = new AuthService(this.authRepository);
    readonly printTicketService = new PrintTicketService(this.configuracionRepository);

    // 3. Capa de Controladores (Inyección de Servicios)
    readonly mesasController = new MesasController(this.mesasService);
    readonly pedidosController = new PedidosController(this.pedidosService);
    readonly pagosController = new PagosController(this.pagosService);
    readonly inventarioController = new InventarioController(this.inventarioService);
    readonly ventasController = new VentasController(this.ventasService);
    readonly reportesController = new ReportesController(this.reportesService);
    readonly configuracionController = new ConfiguracionController(this.configuracionService);
    readonly almacenController = new AlmacenController(this.almacenService);
    readonly productosController = new ProductosController(this.productosService);
    readonly cuentasController = new CuentasController(this.cuentasService);
    readonly authController = new AuthController(this.authService);
    readonly printController = new PrintController(this.printTicketService);
    readonly backupController = new BackupController();
}

export const container = new DIContainer();

