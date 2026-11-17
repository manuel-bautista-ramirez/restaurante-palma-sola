import { IConfiguracionRepository, ConfiguracionRestaurante, ConfiguracionUpdate } from '../repositories/interfaces/IConfiguracionRepository';
import { AppError, BadRequestError } from '../core/errors/AppError';
import { Result, ok, err } from '../core/result/Result';

export class ConfiguracionService {
    constructor(private readonly configRepo: IConfiguracionRepository) {}

    async get(): Promise<Result<ConfiguracionRestaurante, AppError>> {
        const config = await this.configRepo.get();
        return ok(config);
    }

    async update(data: ConfiguracionUpdate): Promise<Result<ConfiguracionRestaurante, AppError>> {
        const updated = await this.configRepo.update(data);
        if (!updated) {
            return err(new BadRequestError('No se pudo actualizar la configuración.'));
        }
        const config = await this.configRepo.get();
        return ok(config);
    }
}
