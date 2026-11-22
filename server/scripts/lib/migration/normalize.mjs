// Normalización de valores SQLite → MySQL.
// SQLite puede guardar fechas como 'YYYY-MM-DDTHH:MM:SS.sssZ' (ISO con T/Z)
// o 'YYYY-MM-DD HH:MM:SS'. MySQL DATETIME solo acepta el segundo formato.
export const normalizeValue = (v) => {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
        return v.replace('T', ' ').replace(/\.\d+Z?$/, '').replace('Z', '');
    }
    return v;
};
