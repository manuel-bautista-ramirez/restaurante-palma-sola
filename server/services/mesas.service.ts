import { IMesasRepository, MesaEntity } from '@/repositories/interfaces/IMesasRepository';
import { AppError, NotFoundError, BadRequestError, ConflictError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { Result, ok, err } from '@/core/result/Result';

export class MesasService {
    constructor(private readonly mesasRepo: IMesasRepository) {}

    async getAll(): Promise<Result<MesaEntity[], AppError>> {
        const mesas = await this.mesasRepo.findAll();
        return ok(mesas);
    }

    async getById(id: number): Promise<Result<MesaEntity, NotFoundError>> {
        const mesa = await this.mesasRepo.findById(id);
        if (!mesa) {
            return err(new NotFoundError(`Mesa con ID ${id} no encontrada.`));
        }
        return ok(mesa);
    }

    async create(numero: number, capacidad = 4): Promise<Result<MesaEntity, ConflictError>> {
        const existente = await this.mesasRepo.findByNumero(numero);
        if (existente) {
            return err(new ConflictError(`Ya existe una mesa con el número ${numero}.`));
        }

        const id = await this.mesasRepo.create(numero, capacidad);
        return ok({
            id,
            numero,
            capacidad,
            estado: 'disponible'
        });
    }

    async updateEstado(id: number, estado: string): Promise<Result<{ mesa_id: number; numero: number; estado: string }, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;
        
        // Si el estado ya es el deseado, retornar éxito sin actualizar (idempotencia)
        if (mesa.estado === estado) {
            return ok({
                mesa_id: id,
                numero: mesa.numero,
                estado
            });
        }
        
        const updated = await this.mesasRepo.updateEstado(id, estado);
        if (!updated) {
            return err(new BadRequestError('No se pudo actualizar el estado de la mesa.'));
        }

        eventBus.emitEvent('mesa:estado_cambiado', {
            mesaId: id,
            estado,
            mesaNumero: mesa.numero
        });

        return ok({
            mesa_id: id,
            numero: mesa.numero,
            estado
        });
    }

    async remove(id: number): Promise<Result<{ success: boolean; message: string }, AppError>> {
        const mesaResult = await this.getById(id);
        if (mesaResult.isErr()) {
            return err(mesaResult.error);
        }

        const mesa = mesaResult.value;
        if (mesa.estado !== 'disponible') {
            return err(new BadRequestError('Solo se pueden eliminar mesas que estén en estado "disponible".'));
        }

        await this.mesasRepo.delete(id);
        return ok({ success: true, message: `Mesa #${mesa.numero} eliminada correctamente.` });
    }
}
