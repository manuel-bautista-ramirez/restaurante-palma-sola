# Especificación de Requisitos de Software (ERS)
## Sistema de Gestión y Atención al Cliente - Restaurante La Palma Sola

---

## 1. Introducción
El presente documento establece los requerimientos funcionales y no funcionales, reglas de negocio y matriz de seguridad para la plataforma digital del **Restaurante La Palma Sola**. El objetivo principal es optimizar la toma de comandas, agilizar la comunicación en tiempo real entre el área de atención al cliente (meseros), producción (cocina y bar), y liquidación/cobro (caja), garantizando el control riguroso del inventario y la emisión de reportes administrativos.

---

## 2. Matriz de Roles y Permisos

| Rol | Descripción de Acceso y Funciones |
| :--- | :--- |
| **Administrador** | Acceso total al sistema. Gestión de menú (platillos, precios, áreas), usuarios, configuración de impresoras, ajustes de inventario, cancelación de comandas y acceso a reportes financieros/ventas. |
| **Mesero** | Apertura y consulta del plano de mesas, toma y envío de comandas (comida/bebida), adición de observaciones/complementos y consulta del estado de preparación en tiempo real. |
| **Cajero** | Visualización de cuentas por mesa, división de cuentas, cobro mediante pago único o mixto (Efectivo, Tarjeta, Transferencia), cálculo de cambio e impresión de tickets. |
| **Cocinero** | Pantalla interactiva KDS (Kitchen Display System) para visualizar comandas de platillos asignados a Cocina, temporizadores de tiempo transcurrido y botón para marcar platillos como "Listos". |
| **Barman** | Pantalla interactiva BDS (Bar Display System) para comandas asignadas a la barra de bebidas, gestión de tiempos y marcación de bebidas preparadas. |

---

## 3. Requisitos Funcionales (RF)

### RF-01: Gestión del Plano de Mesas
- **RF-01.1**: El sistema debe representar gráficamente la distribución de las mesas del restaurante.
- **RF-01.2**: Las mesas deben transicionar automáticamente a través de 6 estados visuales:
  1. `Disponible` (Verde): Mesa libre.
  2. `Ocupada` (Azul): Mesa asignada a comensales con cuenta abierta.
  3. `Pedido en Proceso` (Naranja): Comanda enviada a Cocina/Bar en preparación.
  4. `Pedido Servido` (Púrpura): Platillos/bebidas entregados a la mesa.
  5. `Esperando Pago` (Amarillo): Solicitud de pre-cuenta realizada.
  6. `Pagada / Por Limpiar` (Gris): Cuenta saldada, pendiente de liberación.

### RF-02: Gestión del Menú y Catálogo de Productos
- **RF-02.1**: Categorización de productos (ej. Hamburguesas, Mariscos, Bebidas, Postres, Entradas, Coctelería).
- **RF-02.2**: Definición del área de producción de cada producto: `Cocina` o `Bar`.
- **RF-02.3**: Soporte para complementos u observaciones por ítem (ej. "Sin cebolla", "Término medio", "Extra queso").
- **RF-02.4**: Control de disponibilidad rápido (`Disponible` / `Agotado`).

### RF-03: Toma y Enrutamiento Automático de Pedidos
- **RF-03.1**: El mesero selecciona la mesa y añade platillos/bebidas desde la interfaz táctil.
- **RF-03.2**: Al presionar "Enviar Pedido", el sistema enruta automáticamente los ítems:
  - Platillos -> Pantalla KDS de Cocina (y/o impresora térmica de Cocina).
  - Bebidas -> Pantalla BDS de Bar (y/o impresora térmica de Bar).
- **RF-03.3**: Modificación o cancelación de pedidos con validación de contraseña de Administrador una vez que el pedido ha ingresado a cocina/bar.

### RF-04: Pantallas Interactivas KDS / BDS
- **RF-04.1**: Notificación auditiva y visual en tiempo real al ingresar una nueva comanda via WebSockets.
- **RF-04.2**: Código de colores por antigüedad del pedido (ej. Verde < 10 min, Amarillo 10-20 min, Rojo > 20 min).
- **RF-04.3**: Cambio de estado a "Listo" notificando instantáneamente al mesero en su tablet.

### RF-05: Módulo de Caja, División de Cuentas y Cobro
- **RF-05.1**: Emisión de Pre-cuenta detallada.
- **RF-05.2**: Soporte para división de cuenta (por consumo individual o por partes iguales).
- **RF-05.3**: Procesamiento de pagos mediante:
  - Efectivo (con cálculo automático de cambio).
  - Tarjeta de Crédito/Débito (registro de número de referencia de terminal).
  - Transferencia Bancaria (registro de folio).
  - **Pago Mixto**: Combinación de dos o más métodos para saldar una misma cuenta.
- **RF-05.4**: Emisión e impresión de comprobantes de pago (ticket fiscal / recibo simplificado ESC/POS).

### RF-06: Control de Inventario
- **RF-06.1**: Descuento automático de existencias según los productos vendidos.
- **RF-06.2**: Alertas de stock mínimo configurable por producto.
- **RF-06.3**: Registro de movimientos de inventario (Entradas, Salidas por merma/daño, Ajustes manuales) indicando usuario y justificación.

### RF-07: Reportes e Inteligencia de Negocio
- **RF-07.1**: Ventas del día y desglose por turno/cajero (cierre de caja X y Z).
- **RF-07.2**: Ventas agrupadas por método de pago (Efectivo, Tarjeta, Transferencia, Mixto).
- **RF-07.3**: Top de productos más vendidos y categorías con mayor rentabilidad.
- **RF-07.4**: Historial auditado de cancelaciones y descuentos otorgados.

---

## 4. Requisitos No Funcionales (RNF)

- **RNF-01 (Tiempo Real)**: La latencia de actualización entre la tablet del mesero y las pantallas de Cocina/Bar debe ser inferior a 500ms mediante WebSockets.
- **RNF-02 (Usabilidad)**: Interfaz táctil adaptada a pantallas de 10" (tablets) con botones amplios, contraste accesible y navegación con un máximo de 3 toques para agregar un producto.
- **RNF-03 (Disponibilidad)**: Funcionamiento continuo en red local (LAN), evitando interrupciones si falla la conexión a Internet externa.
- **RNF-04 (Impresión)**: Compatibilidad con protocolos estándar de impresión ESC/POS (Red TCP/IP o USB).
- **RNF-05 (Seguridad)**: Encriptación de contraseñas con bcrypt y autenticación mediante JWT (JSON Web Tokens).

---

## 5. Reglas de Negocio (RN)

- **RN-01**: Ninguna mesa puede cerrarse en caja si registra platillos o bebidas pendientes de entrega sin autorizar cancelación.
- **RN-02**: Las modificaciones a pedidos enviados requieren autorización expresa de un rol de Administrador.
- **RN-03**: En pagos mixtos, la suma de las aportaciones individuales debe corresponder exactamente al saldo total pendiente de la cuenta.
- **RN-04**: El stock de un producto marcado como "Agotado" impedirá su selección en la tablet de los meseros.
