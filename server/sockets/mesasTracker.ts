import type { Server as SocketIOServer } from 'socket.io';
import type { JwtUserPayload } from '../core/middlewares/auth.js';

export interface MesaEnTiempoReal {
    mesaId: number;
    meseroId: number;
    meseroNombre: string;
    socketId: string;
    iniciadoEn: string;
}

/** Snapshot público: sin socketId (dato interno de conexión). */
export type MesaSnapshot = Omit<MesaEnTiempoReal, 'socketId'>;

const aSnapshot = (m: MesaEnTiempoReal): MesaSnapshot => ({
    mesaId: m.mesaId,
    meseroId: m.meseroId,
    meseroNombre: m.meseroNombre,
    iniciadoEn: m.iniciadoEn
});

/**
 * Estado en tiempo real de mesas atendidas y en captura de comanda.
 * Única responsabilidad: mantener los dos mapas y emitir sus snapshots.
 * La responsabilidad de la mesa permanece hasta que se liquide la cuenta.
 */
export class MesasEnTiempoRealTracker {
    private readonly atendidas = new Map<number, MesaEnTiempoReal>();
    private readonly enCaptura = new Map<number, MesaEnTiempoReal>();

    constructor(private readonly io: SocketIOServer) {}

    listarAtendidas(): MesaSnapshot[] {
        return Array.from(this.atendidas.values()).map(aSnapshot);
    }

    listarCaptura(): MesaSnapshot[] {
        return Array.from(this.enCaptura.values()).map(aSnapshot);
    }

    iniciarCaptura(user: JwtUserPayload, mesaId: number, socketId: string): { ok: boolean; meseroNombre?: string } {
        const actual = this.enCaptura.get(mesaId);
        if (actual && actual.socketId !== socketId) {
            return { ok: false, meseroNombre: actual.meseroNombre };
        }

        this.enCaptura.set(mesaId, {
            mesaId,
            meseroId: user.id,
            meseroNombre: user.nombre,
            socketId,
            iniciadoEn: new Date().toISOString()
        });
        this.emitirCaptura();
        return { ok: true };
    }

    terminarCaptura(mesaId: number, socketId: string): void {
        if (this.enCaptura.get(mesaId)?.socketId !== socketId) return;
        this.enCaptura.delete(mesaId);
        this.emitirCaptura();
    }

    /** El primer mesero que registra un pedido queda como responsable de la mesa. */
    iniciarAtencion(user: JwtUserPayload, mesaId: number, socketId: string): void {
        if (this.atendidas.has(mesaId)) return;

        console.log(`Mesero "${user.nombre}" (#${user.id}) quedó como responsable de la Mesa #${mesaId}`);
        this.atendidas.set(mesaId, {
            mesaId,
            meseroId: user.id,
            meseroNombre: user.nombre,
            socketId,
            iniciadoEn: new Date().toISOString()
        });
        this.emitirAtendidas();
    }

    terminarAtencion(mesaId: number, socketId: string): void {
        if (this.atendidas.get(mesaId)?.socketId !== socketId) return;

        console.log(`Mesa #${mesaId} liberada de atención`);
        this.atendidas.delete(mesaId);
        this.emitirAtendidas();
    }

    /** Libera la mesa atendida (p. ej. al confirmarse el pago). */
    liberarMesa(mesaId: number): void {
        if (this.atendidas.delete(mesaId)) {
            this.emitirAtendidas();
        }
    }

    /** Limpia las capturas activas de un socket al desconectarse. */
    liberarPorSocket(socketId: string): void {
        let huboCambios = false;
        for (const [mesaId, info] of this.enCaptura.entries()) {
            if (info.socketId === socketId) {
                this.enCaptura.delete(mesaId);
                huboCambios = true;
            }
        }
        if (huboCambios) {
            this.emitirCaptura();
        }
    }

    private emitirAtendidas(): void {
        this.io.emit('mesas_atendidas_actualizadas', this.listarAtendidas());
    }

    private emitirCaptura(): void {
        this.io.emit('mesas_en_captura_actualizadas', this.listarCaptura());
    }
}
