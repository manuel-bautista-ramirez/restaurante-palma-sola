/**
 * Patrón Result (Type-safe Success/Failure Handling)
 * Permite modelar operaciones que pueden fallar sin recurrir a excepciones no controladas (throw).
 */

export class Ok<T, E = never> {
    readonly isSuccess = true as const;
    readonly isFailure = false as const;

    constructor(public readonly value: T) {}

    isOk(): this is Ok<T, E> {
        return true;
    }

    isErr(): this is Err<T, E> {
        return false;
    }

    map<U>(fn: (value: T) => U): Result<U, E> {
        return new Ok(fn(this.value));
    }

    mapErr<F>(_fn: (error: E) => F): Result<T, F> {
        return new Ok(this.value);
    }

    unwrapOr(_fallback: T): T {
        return this.value;
    }
}

export class Err<T = never, E = unknown> {
    readonly isSuccess = false as const;
    readonly isFailure = true as const;

    constructor(public readonly error: E) {}

    isOk(): this is Ok<T, E> {
        return false;
    }

    isErr(): this is Err<T, E> {
        return true;
    }

    map<U>(_fn: (value: T) => U): Result<U, E> {
        return new Err(this.error);
    }

    mapErr<F>(fn: (error: E) => F): Result<T, F> {
        return new Err(fn(this.error));
    }

    unwrapOr(fallback: T): T {
        return fallback;
    }
}

export type Result<T, E = Error> = Ok<T, E> | Err<T, E>;

export const ok = <T, E = never>(value: T): Result<T, E> => new Ok(value);
export const err = <T = never, E = unknown>(error: E): Result<T, E> => new Err(error);
