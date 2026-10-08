import { Request, Response } from 'express';
import { configuracionModel } from '../models/configuracion.js';

export const getConfiguracion = async (req: Request, res: Response) => {
    try {
        const config = await configuracionModel.get();
        res.json(config);
    } catch (err) {
        console.error('Error al obtener configuración:', err);
        res.status(500).json({ error: 'Error al obtener configuración.' });
    }
};

export const updateConfiguracion = async (req: Request, res: Response) => {
    try {
        const { nombre_comercial, telefono, direccion, horario_atencion } = req.body;
        
        const updated = await configuracionModel.update({
            nombre_comercial,
            telefono,
            direccion,
            horario_atencion
        });

        if (!updated) {
            return res.status(400).json({ error: 'No se pudo actualizar la configuración.' });
        }

        const config = await configuracionModel.get();
        res.json({ message: 'Configuración actualizada exitosamente.', config });
    } catch (err) {
        console.error('Error al actualizar configuración:', err);
        res.status(500).json({ error: 'Error al actualizar configuración.' });
    }
};
