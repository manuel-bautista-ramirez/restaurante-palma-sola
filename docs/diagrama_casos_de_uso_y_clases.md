# Diagramas de Casos de Uso, Clases y Secuencia UML
## Restaurante La Palma Sola

---

### 1. Diagrama UML de Casos de Uso

```mermaid
graph TD
    subgraph Actores
        M[Mesero]
        C[Cocinero]
        B[Barman]
        CJ[Cajero]
        A[Administrador]
    end

    subgraph Sistema Palma Sola
        UC1[Consultar Plano de Mesas]
        UC2[Registrar / Enviar Comanda]
        UC3[Modificar / Cancelar Pedido]
        UC4[Visualizar Comandas Cocina KDS]
        UC5[Visualizar Comandas Bar BDS]
        UC6[Marcar Ítem como Listo]
        UC7[Generar Pre-Cuenta / Dividir Cuenta]
        UC8[Procesar Pago Efectivo / Tarjeta / Transferencia / Mixto]
        UC9[Imprimir Ticket ESC/POS]
        UC10[Gestionar Menú y Precios]
        UC11[Ajustar Inventario]
        UC12[Consultar Reportes Financieros]
    end

    M --> UC1
    M --> UC2
    M --> UC3
    
    C --> UC4
    C --> UC6

    B --> UC5
    B --> UC6

    CJ --> UC7
    CJ --> UC8
    CJ --> UC9

    A --> UC3
    A --> UC10
    A --> UC11
    A --> UC12
```

---

### 2. Diagrama de Clases UML

```mermaid
classDiagram
    class Usuario {
        +int id
        +string nombre
        +string usuario
        +string rol
        +autenticar() boolean
    }

    class Mesa {
        +int id
        +int numero
        +int capacidad
        +string estado
        +cambiarEstado(nuevoEstado)
    }

    class Producto {
        +int id
        +string codigo
        +string nombre
        +decimal precio
        +string area
        +boolean disponible
        +actualizarPrecio(nuevoPrecio)
    }

    class Pedido {
        +int id
        +DateTime fecha
        +string estado
        +agregarItem(producto, cantidad, obs)
        +cancelarPedido(adminAuth)
        +calcularTotal() decimal
    }

    class DetallePedido {
        +int id
        +int cantidad
        +decimal precioUnitario
        +string observaciones
        +string estadoItem
        +marcarComoListo()
    }

    class Cuenta {
        +int id
        +decimal subtotal
        +decimal descuento
        +decimal total
        +string estado
        +dividirCuenta(numPartes)
    }

    class Pago {
        +int id
        +string metodoPago
        +decimal monto
        +decimal efectivoRecibido
        +decimal cambio
        +string referencia
        +procesarPago() boolean
    }

    class Inventario {
        +int id
        +int existenciaActual
        +int existenciaMinima
        +descontarStock(cantidad)
        +registrarAjuste(tipo, cantidad, motivo)
    }

    Mesa "1" -- "0..*" Pedido : asignado_a
    Usuario "1" -- "0..*" Pedido : atiende
    Pedido "1" *-- "1..*" DetallePedido : contiene
    Producto "1" -- "0..*" DetallePedido : referencia
    Producto "1" -- "1" Inventario : gestiona
    Pedido "1" -- "1" Cuenta : genera
    Cuenta "1" -- "1..*" Pago : liquidado_con
```

---

### 3. Diagrama de Secuencia: Flujo Completo de Comanda y Cobro

```mermaid
sequenceDiagram
    autonumber
    actor M as Mesero
    participant SYS as App Web (React)
    participant API as API Server (Node.js)
    participant DB as MySQL DB
    participant KDS as Pantalla Cocina / Bar
    actor CJ as Cajero

    M->>SYS: Selecciona Mesa y Productos (Hamburguesa + Cerveza)
    M->>SYS: Presiona "Enviar Pedido"
    SYS->>API: POST /api/pedidos {mesa_id, items}
    API->>DB: INSERT Pedido y DetallePedido
    API->>DB: UPDATE Mesas SET estado = 'en_proceso'
    API-->>SYS: Confirma Pedido Creado (#104)
    API->>KDS: Emit Event (Socket.io) -> Nueva Comanda
    KDS-->>KDS: Reproduce sonido alert y muestra ticket en pantalla

    note over KDS: Cocinero / Barman preparan items
    KDS->>API: PUT /api/pedidos/items/104/listo
    API->>DB: UPDATE estado_item = 'listo'
    API->>SYS: Emit Event (Socket.io) -> "Mesa #4 Lista para servir"

    note over M,CJ: Comensales terminan consumo
    M->>SYS: Solicita Pre-Cuenta (Mesa #4)
    SYS->>API: POST /api/cuentas/precuenta
    API-->>CJ: Muestra Pre-cuenta en Pantalla de Caja
    CJ->>SYS: Registra Pago Mixto ($200 Efectivo + $150 Tarjeta)
    SYS->>API: POST /api/pagos/procesar
    API->>DB: INSERT Pagos (2 registros) y UPDATE Cuentas (estado='pagada')
    API->>DB: UPDATE Mesas SET estado = 'disponible'
    API->>DB: UPDATE Inventario (Descuento automático de insumos)
    API-->>SYS: Genera e Imprime Ticket ESC/POS
```
