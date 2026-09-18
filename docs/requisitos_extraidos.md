PROYECTO DE INGENIERÍA DE SOFTWARESistema de Gestión y Atención al ClienteRestaurante La Palma Sola

Versión 3.0 – Documento profesional de análisis, diseño y levantamiento de requerimientos.

1. Resumen Ejecutivo

El sistema digitaliza la operación interna del restaurante. El cliente consulta un menú físico y el mesero registra la orden desde una tablet. El sistema distribuye automáticamente los productos a cocina y bar, administra cuentas, pagos e inventario.

2. Arquitectura General del Sistema

Flujo principal:

Cliente → Menú Físico → Mesero (Tablet) → Base de Datos → Cocina / Bar → Mesero → Caja → Pago → Inventario

3. Análisis de Requisitos (Actualizado)

Módulo

Funciones principales

Mesas

Abrir mesa, consultar estado, cerrar mesa, cambiar estado automáticamente.

Menú

Categorías, productos, precios, disponibilidad, complementos.

Pedidos

Crear, modificar, cancelar, enviar, consultar estado.

Cocina

Recibir pedidos, preparar, actualizar estado.

Bar

Recibir bebidas, preparar, actualizar estado.

Caja

Consultar cuenta, cobrar, dividir cuenta, cerrar cuenta.

Inventario

Entradas, salidas, ajustes y productos agotados.

Reportes

Ventas, pagos, inventario, productos más vendidos.

4. Estados de las Mesas

Estado

Descripción

Disponible

Mesa libre para recibir clientes.

Ocupada

Mesa con clientes y cuenta abierta.

Pedido en proceso

Existe un pedido en preparación.

Esperando pago

Cliente terminó de consumir.

Pagada

Cuenta liquidada.

Disponible nuevamente

Mesa lista para un nuevo cliente.

5. Gestión del Menú (Base de Datos Principal)

Campo

Descripción

Código

Identificador del producto.

Categoría

Hamburguesas, mariscos, bebidas, postres...

Nombre

Nombre del producto.

Descripción

Descripción corta del platillo.

Precio

Precio vigente.

Área

Cocina o Bar.

Disponible

Disponible / Agotado.

Complementos

Extras permitidos.

Imagen

Fotografía opcional.

6. Gestión de Pedidos

Caso

Descripción

Registrar pedido

El mesero selecciona la mesa y agrega productos.

Modificar pedido

Solo antes de enviarlo o con permisos.

Cancelar pedido

Según permisos del administrador.

Enviar pedido

Distribuye automáticamente cocina/bar.

Seguimiento

Mesero consulta estado del pedido.

7. Gestión de Pagos

Método

Datos registrados

💵 Efectivo

Total, efectivo recibido y cambio.

🏦 Transferencia

Importe y folio o referencia.

💳 Tarjeta

Importe, tipo de tarjeta y referencia de operación.

Pago Mixto

Permitir combinar efectivo + tarjeta + transferencia.

8. Reportes Administrativos

Reporte

Usuario

Ventas por día

Administrador

Ventas por rango de fechas

Administrador

Ventas por método de pago

Administrador / Caja

Productos más vendidos

Administrador

Inventario disponible

Administrador

Historial de pedidos

Administrador

Historial de cancelaciones

Administrador

9. Reglas de Negocio

El cliente únicamente consulta el menú físico.

El mesero registra la orden desde una tablet.

Cada pedido pertenece a una mesa.

Los productos se envían automáticamente a cocina o bar.

Una cuenta puede pagarse en efectivo, transferencia, tarjeta o pago mixto.

Solo usuarios autorizados pueden modificar precios, cancelar pedidos o gestionar inventario.

10. Diccionario de Datos (Base de Datos)

Tabla

Campos principales

mesas

id, numero, estado, capacidad

categorias

id, nombre

productos

id, categoria_id, nombre, precio, area, disponible

pedidos

id, mesa_id, mesero_id, estado, fecha

detalle_pedido

pedido_id, producto_id, cantidad, observaciones

pagos

cuenta_id, metodo_pago, importe, referencia, cambio

inventario

producto_id, existencia

movimientos_inventario

inventario_id, tipo, cantidad, fecha

11. Diagrama UML de Casos de Uso

Versión actualizada del sistema con el módulo Menú incluido.

12. Diagrama de Actividades (Descripción)

InicioCliente consulta menú físico.Mesero registra pedido.Sistema separa Cocina y Bar.Preparación.Mesero entrega pedido.Caja registra pago.Inventario actualiza existencias.Fin.

13. Próximos Diagramas del Proyecto

Diagrama

Estado

Diagrama Entidad-Relación (DER)

Pendiente (se desarrollará).

Diagrama de Clases UML

Pendiente.

Mockups UI/UX

Pendiente.

Arquitectura Node.js + React + MySQL

Pendiente.

14. Validación con el Cliente

Espacio para firma y aprobación del propietario del Restaurante La Palma Sola.

Campo

Información

Propietario

________________________________

Fecha

________________________________

Firma

________________________________

Versión aprobada

________________________________