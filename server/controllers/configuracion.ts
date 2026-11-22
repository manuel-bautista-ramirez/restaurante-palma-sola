import { Request, Response, NextFunction } from 'express';
import { ConfiguracionService } from '../services/configuracion.service';
import { CONFIG_MESSAGES } from '../constants/index.js';
import type { ConfiguracionUpdate } from '../repositories/interfaces/IConfiguracionRepository';

export class ConfiguracionController {
    constructor(private readonly configService: ConfiguracionService) {}

    getConfiguracion = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.configService.get();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    updateConfiguracion = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { nombre_comercial, telefono, direccion, horario_atencion } = req.body;
            const data: ConfiguracionUpdate = { nombre_comercial, telefono, direccion, horario_atencion };

            const result = await this.configService.update(data);
            if (result.isErr()) return next(result.error);

            res.json({ message: CONFIG_MESSAGES.UPDATED, config: result.value });
        } catch (err) {
            next(err);
        }
    };
}
