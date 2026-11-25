import type { Rule } from './rules';
import { toNumber, toInteger } from './sanitize';

/**
 * FormValidator — validador de formularios declarativo.
 *
 * - Cada campo registra sus reglas (Rule[]) y un sanitizador opcional.
 * - validate() ejecuta reglas sobre los valores crudos y devuelve:
 *     ok      → todos los campos válidos
 *     errors  → mapa campo → mensaje (para resaltar inputs)
 *     data    → valores NORMALIZADOS listos para enviar (trim, números
 *               parseados, códigos en mayúsculas) — "propagación" del
 *               formulario antes del submit.
 *
 * OCP: un formulario nuevo solo declara campos; campos/reglas nuevos
 * se agregan en rules.ts sin tocar este archivo.
 */

export type Sanitizer = (value: unknown) => unknown;

export interface FieldConfig {
  rules: Rule[];
  sanitize?: Sanitizer;
}

export interface ValidationResult<T> {
  ok: boolean;
  errors: Partial<Record<keyof T & string, string>>;
  /** Valores normalizados; solo completo si ok === true. */
  data: Partial<T>;
  /** Primer error encontrado (para mostrar en el banner de error existente). */
  firstError: string | null;
}

const defaultSanitizers: Record<string, Sanitizer> = {
  string: (v) => String(v ?? '').trim(),
  number: toNumber,
  integer: toInteger,
  upper: (v) => String(v ?? '').trim().toUpperCase(),
};

export class FormValidator<T extends Record<string, unknown>> {
  private readonly fields = new Map<string, FieldConfig>();

  /** Registra un campo con sus reglas. Chainable. */
  field<K extends keyof T & string>(
    name: K,
    rules: Rule[],
    sanitize?: Sanitizer | keyof typeof defaultSanitizers,
  ): this {
    const san =
      typeof sanitize === 'string' ? defaultSanitizers[sanitize] : sanitize;
    this.fields.set(name, { rules, sanitize: san });
    return this;
  }

  validate(values: Record<string, unknown>): ValidationResult<T> {
    const errors: ValidationResult<T>['errors'] = {};
    const data: Record<string, unknown> = {};

    for (const [name, config] of this.fields) {
      const raw = values[name];

      // 1. Reglas sobre el valor crudo (el mensaje nunca es hardcodeado:
      //    cada Rule ya trae su clave de VALIDATION_MESSAGES)
      let fieldError: string | null = null;
      for (const rule of config.rules) {
        fieldError = rule(raw);
        if (fieldError) break;
      }

      if (fieldError) {
        errors[name as keyof T & string] = fieldError;
        continue;
      }

      // 2. Sanitización/normalización pre-submit
      data[name] = config.sanitize ? config.sanitize(raw) : raw;
    }

    const errorEntries = Object.values(errors);
    return {
      ok: errorEntries.length === 0,
      errors,
      data: data as Partial<T>,
      firstError: errorEntries[0] ?? null,
    };
  }
}
