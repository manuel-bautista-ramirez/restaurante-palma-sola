import { Request, Response } from 'express';
import { cuentasModel } from '../models/cuentas.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const cuentas = await cuentasModel.getAll();
        
        // Si el usuario autenticado es mesero, solo retornar cuentas de las mesas que él está atendiendo
        if (req.user?.rol === 'mesero') {
            const misCuentas = cuentas.filter((c: any) => 
                c.mesero_id === req.user.id || 
                (req.user.nombre && c.mesero_nombre?.toLowerCase() === req.user.nombre.toLowerCase())
            );
            return res.json(misCuentas);
        }

        // Si se pasa query param mesero_id (para administradores y cajeros que filtren)
        if (req.query.mesero_id) {
            const meseroId = Number(req.query.mesero_id);
            const filtradas = cuentas.filter((c: any) => c.mesero_id === meseroId);
            return res.json(filtradas);
        }

        res.json(cuentas);
    } catch (err) {
        console.error('Error al obtener cuentas:', err);
        res.status(500).json({ error: 'Error al obtener cuentas.' });
    }
};

export const getById = async (req: Request, res: Response) => {
    try {
        const cuenta = await cuentasModel.getById(Number(req.params.id));
        if (!cuenta) {
            return res.status(404).json({ error: 'Cuenta no encontrada.' });
        }
        res.json(cuenta);
    } catch (err) {
        console.error('Error al obtener cuenta:', err);
        res.status(500).json({ error: 'Error al obtener cuenta.' });
    }
};

export const getByMesa = async (req: Request, res: Response) => {
    try {
        const cuenta = await cuentasModel.getByMesaId(Number(req.params.mesaId));
        if (!cuenta) {
            return res.status(404).json({ error: 'No hay cuenta activa para esta mesa.' });
        }
        res.json(cuenta);
    } catch (err) {
        console.error('Error al obtener cuenta de mesa:', err);
        res.status(500).json({ error: 'Error al obtener cuenta de la mesa.' });
    }
};

export const generarPrecuenta = async (req: Request, res: Response) => {
    try {
        const { mesa_id, pedido_id, descuento } = req.body;

        if (!mesa_id || !pedido_id) {
            return res.status(400).json({ error: 'mesa_id y pedido_id son requeridos.' });
        }

        const cuenta = await cuentasModel.generarPrecuenta(mesa_id, pedido_id, parseFloat(descuento) || 0);

        res.status(201).json({
            message: 'Pre-cuenta generada',
            cuenta
        });
    } catch (err) {
        console.error('Error al generar pre-cuenta:', err);
        res.status(500).json({ error: 'Error al generar pre-cuenta.' });
    }
};
