export interface MesaEntity {
    id: number;
    numero: number;
    capacidad: number;
    estado: string;
}

export interface IMesasRepository {
    findAll(): Promise<MesaEntity[]>;
    findById(id: number): Promise<MesaEntity | null>;
    findByNumero(numero: number): Promise<MesaEntity | null>;
    create(numero: number, capacidad: number): Promise<number>;
    updateEstado(id: number, estado: string): Promise<boolean>;
    delete(id: number): Promise<boolean>;
}
