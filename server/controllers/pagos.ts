import { Request, Response } from 'express';
import { pagosModel } from '../models/pagos.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const pagos = await pagosModel.getAll();
        res.json(pagos);
    } catch (err) {
        console.error('Error al obtener pagos:', err);
        res.status(500).json({ error: 'Error al obtener pagos.' });
    }
};

export const procesarPago = async (req: Request, res: Response) => {
    try {
        const { cuenta_id, pagos } = req.body;
        const cajero_id = req.user.id;

        if (!cuenta_id || !pagos || pagos.length === 0) {
            return res.status(400).json({ error: 'cuenta_id y al menos un pago son requeridos.' });
        }

        const { cuenta, pagosRegistrados } = await pagosModel.procesarPago(cuenta_id, cajero_id, pagos);

        if (req.app.get('io')) {
            req.app.get('io').emit('pago_procesado', {
                cuenta_id,
                mesa_id: cuenta.mesa_id,
                total: cuenta.total
            });
        }

        res.json({
            message: 'Pago procesado exitosamente',
            cuenta_id,
            total: cuenta.total,
            pagos: pagosRegistrados
        });
    } catch (err: any) {
        console.error('Error al procesar pago:', err);
        res.status(400).json({ error: err.message || 'Error al procesar pago.' });
    }
};
