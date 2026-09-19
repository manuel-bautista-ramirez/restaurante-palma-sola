import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { crearPedidoSchema } from '@/schemas/pedidos.schema';
import { procesarPagoSchema } from '@/schemas/pagos.schema';
import { cambiarEstadoMesaSchema } from '@/schemas/mesas.schema';

console.log('🧪 Iniciando verificación de la nueva arquitectura y alias @/ (sin .js)...\n');

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string) {
    totalTests++;
    if (condition) {
        console.log(`  ✅ [PASS] ${testName}`);
        passedTests++;
    } else {
        console.error(`  ❌ [FAIL] ${testName}`);
        process.exitCode = 1;
    }
}

// 1. Test AppError Hierarchy
const notFound = new NotFoundError('Mesa 99 no existe');
assert(notFound instanceof AppError && notFound.statusCode === 404, 'NotFoundError tiene statusCode 404 e instancia de AppError');

const badReq = new BadRequestError('Monto insuficiente');
assert(badReq.statusCode === 400, 'BadRequestError tiene statusCode 400');

// 2. Test Zod Schemas Validation (Positive & Negative)
const validPedido = crearPedidoSchema.safeParse({
    mesa_id: 1,
    items: [{ producto_id: 5, cantidad: 2, observaciones: 'Sin cebolla' }]
});
assert(validPedido.success === true, 'crearPedidoSchema valida comanda correcta');

const invalidPedido = crearPedidoSchema.safeParse({
    mesa_id: -1,
    items: []
});
assert(invalidPedido.success === false, 'crearPedidoSchema rechaza mesa_id negativa y lista vacía');

const validPago = procesarPagoSchema.safeParse({
    cuenta_id: 10,
    pagos: [
        { metodo_pago: 'efectivo', monto: 150, efectivo_recibido: 200 },
        { metodo_pago: 'tarjeta', monto: 50, referencia: 'AUTH-9921' }
    ]
});
assert(validPago.success === true, 'procesarPagoSchema valida pago mixto correctamente');

const invalidPago = procesarPagoSchema.safeParse({
    cuenta_id: 10,
    pagos: [{ metodo_pago: 'bitcoin', monto: 50 }]
});
assert(invalidPago.success === false, 'procesarPagoSchema rechaza método de pago inexistente');

const validMesaEstado = cambiarEstadoMesaSchema.safeParse({ estado: 'en_proceso' });
assert(validMesaEstado.success === true, 'cambiarEstadoMesaSchema valida estado 1 de los 6 permitidos');

const invalidMesaEstado = cambiarEstadoMesaSchema.safeParse({ estado: 'destruida' });
assert(invalidMesaEstado.success === false, 'cambiarEstadoMesaSchema rechaza estado desconocido');

// 3. Test Domain EventBus
let eventReceived: boolean = false;
eventBus.onEvent('pedido:creado', (data) => {
    if (data.pedido.id === 999) {
        eventReceived = true;
    }
});

eventBus.emitEvent('pedido:creado', {
    pedido: {
        id: 999,
        mesa_numero: 4,
        items: [{ area: 'cocina', nombre: 'Ceviche' }]
    }
});

assert(Boolean(eventReceived), 'DomainEventBus emite y recibe eventos tipados');

console.log(`\n========================================`);
console.log(`Resumen de Pruebas: ${passedTests}/${totalTests} aprobadas sin extensión .js`);
console.log(`========================================\n`);
