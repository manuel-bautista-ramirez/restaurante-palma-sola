import express from 'express';
import request from 'supertest';
import { requestIdMiddleware } from '@/core/middlewares/requestId';
import { idempotency } from '@/core/middlewares/idempotency';
import { errorHandler } from '@/core/middlewares/errorHandler';

describe('Estrategias de Resiliencia: Request ID, Idempotencia y Mapeo MySQL', () => {
    describe('1. Request ID Middleware', () => {
        it('debe asignar un X-Request-Id único en la cabecera de respuesta', async () => {
            const app = express();
            app.use(requestIdMiddleware);
            app.get('/test-id', (req, res) => res.json({ id: req.id }));

            const res = await request(app).get('/test-id');
            expect(res.headers['x-request-id']).toBeDefined();
            expect(typeof res.headers['x-request-id']).toBe('string');
            expect(res.body.id).toBe(res.headers['x-request-id']);
        });

        it('debe respetar el x-request-id enviado por el cliente', async () => {
            const app = express();
            app.use(requestIdMiddleware);
            app.get('/test-custom', (req, res) => res.json({ id: req.id }));

            const customId = 'cliente-tablet-mesero-007';
            const res = await request(app).get('/test-custom').set('x-request-id', customId);

            expect(res.headers['x-request-id']).toBe(customId);
            expect(res.body.id).toBe(customId);
        });
    });

    describe('2. Idempotency Middleware', () => {
        it('debe cachear la respuesta para peticiones duplicadas con la misma Idempotency-Key', async () => {
            const app = express();
            app.use(express.json());

            let executionCount = 0;
            app.post('/test-idempotent', idempotency(), (req, res) => {
                executionCount++;
                res.status(201).json({ count: executionCount, item: req.body.item });
            });

            const idempotencyKey = 'comanda-uuid-12345';

            // Primera petición: ejecuta la lógica
            const res1 = await request(app)
                .post('/test-idempotent')
                .set('Idempotency-Key', idempotencyKey)
                .send({ item: 'Hamburguesa' });

            expect(res1.status).toBe(201);
            expect(res1.body.count).toBe(1);
            expect(executionCount).toBe(1);

            // Segunda petición idéntica: debe retornar el resultado cacheado SIN re-ejecutar
            const res2 = await request(app)
                .post('/test-idempotent')
                .set('Idempotency-Key', idempotencyKey)
                .send({ item: 'Hamburguesa' });

            expect(res2.status).toBe(201);
            expect(res2.body.count).toBe(1);
            expect(res2.headers['x-cache-lookup']).toBe('HIT-IDEMPOTENT');
            expect(executionCount).toBe(1); // No incrementó
        });

        it('debe ejecutar normalmente si no se envía Idempotency-Key', async () => {
            const app = express();
            app.use(express.json());

            let executionCount = 0;
            app.post('/normal', idempotency(), (_req, res) => {
                executionCount++;
                res.status(200).json({ executionCount });
            });

            await request(app).post('/normal').send({});
            await request(app).post('/normal').send({});

            expect(executionCount).toBe(2);
        });
    });

    describe('3. Mapeo Semántico de Errores MySQL en errorHandler', () => {
        it('debe traducir ER_DUP_ENTRY a 409 Conflict con requestId', async () => {
            const app = express();
            app.use(requestIdMiddleware);
            app.get('/error-dup', () => {
                const dbError: any = new Error('Duplicate entry for key');
                dbError.code = 'ER_DUP_ENTRY';
                throw dbError;
            });
            app.use(errorHandler);

            const res = await request(app).get('/error-dup');
            expect(res.status).toBe(409);
            expect(res.body.status).toBe('error');
            expect(res.body.message).toContain('El registro ya existe');
            expect(res.body.requestId).toBeDefined();
        });

        it('debe traducir ER_NO_REFERENCED_ROW_2 a 400 Bad Request', async () => {
            const app = express();
            app.use(requestIdMiddleware);
            app.get('/error-fk', () => {
                const dbError: any = new Error('Foreign key fails');
                dbError.code = 'ER_NO_REFERENCED_ROW_2';
                throw dbError;
            });
            app.use(errorHandler);

            const res = await request(app).get('/error-fk');
            expect(res.status).toBe(400);
            expect(res.body.message).toContain('recursos relacionados');
        });

        it('debe traducir ECONNREFUSED a 503 Service Unavailable', async () => {
            const app = express();
            app.use(requestIdMiddleware);
            app.get('/error-db-down', () => {
                const dbError: any = new Error('Connection refused');
                dbError.code = 'ECONNREFUSED';
                throw dbError;
            });
            app.use(errorHandler);

            const res = await request(app).get('/error-db-down');
            expect(res.status).toBe(503);
            expect(res.body.message).toContain('no se encuentra disponible temporalmente');
        });
    });
});
