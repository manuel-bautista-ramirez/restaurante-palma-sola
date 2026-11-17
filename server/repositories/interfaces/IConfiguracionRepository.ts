export interface ConfiguracionRestaurante {
    id: number;
    nombre_comercial: string;
    telefono: string | null;
    direccion: string | null;
    horario_atencion: string;
    actualizado_en: string;
}

export type ConfiguracionUpdate = Partial<Omit<ConfiguracionRestaurante, 'id' | 'actualizado_en'>>;

export interface IConfiguracionRepository {
    get(): Promise<ConfiguracionRestaurante>;
    update(data: ConfiguracionUpdate): Promise<boolean>;
}
