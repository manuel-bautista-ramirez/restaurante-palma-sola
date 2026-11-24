export interface MesaEntity {
    id: number;
    numero: number;
    capacidad: number;
    estado: string;
    zona: string | null;
    cliente_reserva: string | null;
}

export interface IMesasRepository {
    findAll(): Promise<MesaEntity[]>;
    findById(id: number): Promise<MesaEntity | null>;
    findByNumero(numero: number): Promise<MesaEntity | null>;
    create(numero: number, capacidad: number, zona?: string): Promise<number>;
    update(id: number, numero?: number, capacidad?: number, zona?: string): Promise<boolean>;
    updateEstado(id: number, estado: string, clienteReserva?: string | null): Promise<boolean>;
    delete(id: number): Promise<boolean>;
}
