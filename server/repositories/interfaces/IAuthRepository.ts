export type UserRole = 'administrador' | 'mesero' | 'cajero' | 'cocinero' | 'barman';

export interface UserEntity {
    id: number;
    nombre: string;
    usuario: string;
    rol: UserRole;
    activo: boolean | number;
    foto_url?: string | null;
    fecha_creacion?: string;
    [key: string]: any;
}

export interface UserWithPassword extends UserEntity {
    password_hash: string;
}

export interface UserSession {
    id: number;
    nombre: string;
    usuario: string;
    rol: UserRole;
    activo: boolean | number;
}

export interface UserListItem {
    id: number;
    nombre: string;
    usuario: string;
    rol: UserRole;
    activo: boolean | number;
    tiene_foto: boolean | number;
    fecha_creacion?: string;
}

export interface DeleteUserResult {
    success: boolean;
    softDeleted: boolean;
}

export interface IAuthRepository {
    findUserByUsername(usuario: string): Promise<UserWithPassword | null>;
    checkUserExists(usuario: string): Promise<boolean>;
    createUser(nombre: string, usuario: string, passwordHash: string, rol: string): Promise<number>;
    getUserSessionById(id: number): Promise<UserSession | null>;
    getUserById(id: number): Promise<UserEntity | null>;
    getUserPhotoById(id: number): Promise<string | null>;
    updateUserName(id: number, nombre: string): Promise<boolean>;
    updateUserPhoto(id: number, fotoUrl: string): Promise<boolean>;
    listUsers(): Promise<UserListItem[]>;
    updateUser(id: number, nombre: string, rol: string, activo: boolean, passwordHash?: string): Promise<boolean>;
    deleteUser(id: number): Promise<DeleteUserResult>;
}
