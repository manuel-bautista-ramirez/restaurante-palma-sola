import db from '../config/db.js';

function parseJsonField<T = any>(val: any, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function normalizeProducto(row: any) {
  if (!row) return null;
  return {
    ...row,
    disponible: Boolean(row.disponible),
    controla_inventario: Boolean(row.controla_inventario),
    ingredientes: parseJsonField<string[]>(row.ingredientes, []),
    guarniciones: parseJsonField<string[]>(row.guarniciones, []),
    modificadores: parseJsonField<Record<string, any>>(row.modificadores, {
      permite_doble_guarnicion: false,
      precio_doble_guarnicion: 0,
      permite_quitar_ingredientes: true,
      permite_cambios: true,
    }),
  };
}

export const productosModel = {
  async getAll(categoria_id?: number, area?: string) {
    let query = `
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock,
                   COALESCE(i.existencia_minima, 5) AS stock_minimo
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id`;
    const params: any[] = [];
    const conditions: string[] = [];

    if (categoria_id) {
      conditions.push('p.categoria_id = ?');
      params.push(categoria_id);
    }

    if (area) {
      conditions.push('p.area = ?');
      params.push(area);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY c.id ASC, p.nombre ASC';

    return (await db.query(query, params) || []).map(normalizeProducto);
  },

  async getById(id: number) {
    return await db.query(`
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock,
                   COALESCE(i.existencia_minima, 5) AS stock_minimo
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id
            WHERE p.id = ?
        `, [id]) && (await db.query(`
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock,
                   COALESCE(i.existencia_minima, 5) AS stock_minimo
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id
            WHERE p.id = ?
        `, [id])).length > 0 ? normalizeProducto((await db.query(`
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock,
                   COALESCE(i.existencia_minima, 5) AS stock_minimo
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id
            WHERE p.id = ?
        `, [id]))[0]) : null;
  },

  async create(data: any) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const ingredientesVal = typeof data.ingredientes === 'string'
        ? data.ingredientes
        : JSON.stringify(data.ingredientes || []);
      const guarnicionesVal = typeof data.guarniciones === 'string'
        ? data.guarniciones
        : JSON.stringify(data.guarniciones || []);
      const modificadoresVal = typeof data.modificadores === 'string'
        ? data.modificadores
        : JSON.stringify(data.modificadores || {});

      const disponibleVal = data.disponible !== undefined ? (data.disponible ? 1 : 0) : 1;
      const controlaVal = data.controla_inventario ? 1 : 0;

      const result: any = await conn.query(
        `INSERT INTO productos (
                    categoria_id, codigo, nombre, descripcion, precio, area, disponible,
                    controla_inventario, ingredientes, guarniciones, modificadores
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.categoria_id, 
          data.codigo,
          data.nombre,
          data.descripcion || null,
          Number(data.precio),
          data.area || 'cocina',
          disponibleVal,
          controlaVal,
          ingredientesVal,
          guarnicionesVal,
          modificadoresVal
        ]
      );

      const productoId = result.insertId;

      if (controlaVal === 1) {
        await conn.query(
          'INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, ?)',
          [productoId, Number(data.existencia_inicial || data.stock || 0), Number(data.existencia_minima || data.stock_minimo || 5)]
        );
      }

      await conn.commit();
      return productoId;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async update(id: number, data: any) {
    const fields: string[] = [];
    const values: any[] = [];

    if (data.categoria_id !== undefined) {
      fields.push('categoria_id = ?');
      values.push(Number(data.categoria_id));
    }
    if (data.codigo !== undefined) {
      fields.push('codigo = ?');
      values.push(data.codigo);
    }
    if (data.nombre !== undefined) {
      fields.push('nombre = ?');
      values.push(data.nombre);
    }
    if (data.descripcion !== undefined) {
      fields.push('descripcion = ?');
      values.push(data.descripcion);
    }
    if (data.precio !== undefined) {
      fields.push('precio = ?');
      values.push(Number(data.precio));
    }
    if (data.area !== undefined) {
      fields.push('area = ?');
      values.push(data.area);
    }
    if (data.disponible !== undefined) {
      fields.push('disponible = ?');
      values.push(data.disponible ? 1 : 0);
    }
    if (data.controla_inventario !== undefined) {
      fields.push('controla_inventario = ?');
      values.push(data.controla_inventario ? 1 : 0);
    }
    if (data.ingredientes !== undefined) {
      fields.push('ingredientes = ?');
      values.push(typeof data.ingredientes === 'string' ? data.ingredientes : JSON.stringify(data.ingredientes));
    }
    if (data.guarniciones !== undefined) {
      fields.push('guarniciones = ?');
      values.push(typeof data.guarniciones === 'string' ? data.guarniciones : JSON.stringify(data.guarniciones));
    }
    if (data.modificadores !== undefined) {
      fields.push('modificadores = ?');
      values.push(typeof data.modificadores === 'string' ? data.modificadores : JSON.stringify(data.modificadores));
    }

    if (fields.length > 0) {
      values.push(id);
      await db.query(
        `UPDATE productos SET ${fields.join(', ')} WHERE id = ?`,
        values
      );
    }

    // Si actualizan stock o inventario
    if (data.controla_inventario !== undefined && (data.stock !== undefined || data.existencia_actual !== undefined)) {
      const stockActual = Number(data.stock ?? data.existencia_actual ?? 0);
      const stockMinimo = Number(data.stock_minimo ?? data.existencia_minima ?? 5);

      if (data.controla_inventario) {
        const existing: any = await db.query('SELECT id FROM inventario WHERE producto_id = ?', [id]);
        if (existing && existing.length > 0) {
          await db.query('UPDATE inventario SET existencia_actual = ?, existencia_minima = ? WHERE producto_id = ?', [stockActual, stockMinimo, id]);
        } else {
          await db.query('INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, ?)', [id, stockActual, stockMinimo]);
        }
      }
    }

    return true;
  },

  async delete(id: number) {
    // Verificar si tiene pedidos asociados
    const pedidos: any = await db.query('SELECT COUNT(*) as count FROM detalle_pedido WHERE producto_id = ?', [id]);
    const tienePedidos = Number(pedidos?.[0]?.count || 0) > 0;

    if (tienePedidos) {
      await db.query('UPDATE productos SET disponible = 0 WHERE id = ?', [id]);
      return { deleted: false, deactivated: true, message: 'El producto tiene comandas registradas, se marcó como agotado para mantener el historial.' };
    } else {
      await db.query('DELETE FROM inventario WHERE producto_id = ?', [id]);
      const res: any = await db.query('DELETE FROM productos WHERE id = ?', [id]);
      return { deleted: Boolean(res?.affectedRows > 0), deactivated: false, message: 'Producto eliminado correctamente.' };
    }
  },

  async getCategorias() {
    const rows: any = await db.query('SELECT * FROM categorias ORDER BY id ASC');
    return rows || [];
  },

  async createCategoria(nombre: string, descripcion?: string) {
    const res: any = await db.query(
      'INSERT INTO categorias (nombre, descripcion, activa) VALUES (?, ?, 1)',
      [nombre.trim(), descripcion?.trim() || null]
    );
    return { id: res.insertId, nombre: nombre.trim(), descripcion: descripcion?.trim() || null, activa: 1 };
  }
};
