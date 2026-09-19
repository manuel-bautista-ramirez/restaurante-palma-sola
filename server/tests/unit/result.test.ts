import { ok, err, Result } from '@/core/result/Result';

describe('Patrón Result (Ok / Err)', () => {
    describe('Ok', () => {
        it('debe representar un caso de éxito con isOk() = true', () => {
            const res: Result<string, Error> = ok('Comanda creada');
            expect(res.isOk()).toBe(true);
            expect(res.isErr()).toBe(false);
            if (res.isOk()) {
                expect(res.value).toBe('Comanda creada');
            }
        });

        it('map debe transformar el valor interno', () => {
            const res = ok(10).map(n => n * 2);
            expect(res.isOk()).toBe(true);
            if (res.isOk()) {
                expect(res.value).toBe(20);
            }
        });

        it('unwrapOr debe retornar el valor sin usar el fallback', () => {
            const res = ok('Valor real');
            expect(res.unwrapOr('Fallback')).toBe('Valor real');
        });
    });

    describe('Err', () => {
        it('debe representar un fallo con isErr() = true', () => {
            const error = new Error('Mesa no existe');
            const res: Result<string, Error> = err(error);
            expect(res.isOk()).toBe(false);
            expect(res.isErr()).toBe(true);
            if (res.isErr()) {
                expect(res.error).toBe(error);
            }
        });

        it('map no debe alterar el error de Err', () => {
            const res: Result<number, string> = err('Fallo');
            const mapped = res.map(n => n * 2);
            expect(mapped.isErr()).toBe(true);
            if (mapped.isErr()) {
                expect(mapped.error).toBe('Fallo');
            }
        });

        it('mapErr debe transformar el error', () => {
            const res = err('Fallo simple').mapErr(e => new Error(e));
            expect(res.isErr()).toBe(true);
            if (res.isErr()) {
                expect(res.error).toBeInstanceOf(Error);
                expect(res.error.message).toBe('Fallo simple');
            }
        });

        it('unwrapOr debe retornar el fallback en caso de error', () => {
            const res: Result<string, string> = err('error');
            expect(res.unwrapOr('Fallback')).toBe('Fallback');
        });
    });
});
