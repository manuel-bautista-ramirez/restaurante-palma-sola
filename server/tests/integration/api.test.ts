import request from 'supertest';
import app from '@/app.js';

describe('Integración API REST (Express + Supertest)', () => {
    it('GET / debe responder con status 200 y mensaje de salud', async () => {
        const res = await request(app).get('/');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('OK');
        expect(res.body.service).toContain('Restaurante La Palma Sola');
    });

    it('GET /api/health debe responder 200', async () => {
        const res = await request(app).get('/api/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('healthy');
    });

    it('Rutas no existentes deben retornar 404 estructurado', async () => {
        const res = await request(app).get('/api/ruta-inexistente-xyz');
        expect(res.status).toBe(404);
        expect(res.body.status).toBe('error');
        expect(res.body.statusCode).toBe(404);
        expect(res.body.message).toContain('Ruta no encontrada');
    });

    it('POST /api/pedidos sin token debe ser rechazado con 401', async () => {
        const res = await request(app)
            .post('/api/pedidos')
            .send({ mesa_id: 1, items: [{ producto_id: 1, cantidad: 1 }] });

        expect(res.status).toBe(401);
        expect(res.body.error).toContain('Token no proporcionado');
    });
});
