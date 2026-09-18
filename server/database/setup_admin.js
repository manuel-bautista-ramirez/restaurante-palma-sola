// Script para generar hash de contraseña para el usuario admin
import bcrypt from 'bcrypt';

const password = process.argv[2] || 'admin123';

const hash = await bcrypt.hash(password, 10);
console.log('Hash generado para contraseña:', password);
console.log(hash);
console.log('\nPara actualizar el usuario admin en la base de datos:');
console.log(`UPDATE usuarios SET password_hash = '${hash}' WHERE usuario = 'admin';`);