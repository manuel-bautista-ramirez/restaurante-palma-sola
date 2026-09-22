import { Request, Response } from 'express';
import { InventarioService } from '../services/inventario.service';

export class InventarioController {
    constructor(private readonly inventarioService: InventarioService) {}

    async getAll(req: Request, res: Response) {
        try {
            const result = await this.inventarioService.getAll();
            if (result.isErr()) {
                return res.status(500).json({ error: result.error.message });
            }
            res.json(result.value);
        } catch (err) {
            console.error('Error al obtener inventario:', err);
            res.status(500).json({ error: 'Error al obtener inventario.' });
        }
    }

    async restock(req: Request, res: Response) {
        try {
            const { cantidad, motivo } = req.body;
            const productoId = Number(req.params.productoId);

            const result = await this.inventarioService.restock({
                producto_id: productoId,
                cantidad,
                motivo
            });

            if (result.isErr()) {
                return res.status(400).json({ error: result.error.message });
            }

            res.json(result.value);
        } catch (err: any) {
            console.error('Error en restock:', err);
            res.status(500).json({ error: err.message || 'Error al actualizar stock.' });
        }
    }

    async ajuste(req: Request, res: Response) {
        try {
            const { tipo, cantidad, motivo } = req.body;
            const productoId = Number(req.params.productoId);

            const result = await this.inventarioService.ajuste({
                producto_id: productoId,
                tipo,
                cantidad,
                motivo
            });

            if (result.isErr()) {
                return res.status(400).json({ error: result.error.message });
            }

            res.json(result.value);
        } catch (err) {
            console.error('Error en ajuste de inventario:', err);
            res.status(500).json({ error: 'Error al registrar ajuste.' });
        }
    }

    async getMovimientos(req: Request, res: Response) {
        try {
            const result = await this.inventarioService.getMovimientos();
            if (result.isErr()) {
                return res.status(500).json({ error: result.error.message });
            }
            res.json(result.value);
        } catch (err) {
            console.error('Error al obtener movimientos:', err);
            res.status(500).json({ error: 'Error al obtener movimientos.' });
        }
    }
}
