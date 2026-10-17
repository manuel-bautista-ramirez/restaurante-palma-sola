import { useEffect, useState } from 'react';
import Layout from '@/components/layout/Layout';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Table from '@/components/ui/Table';

interface UserInfo {
  id: number;
  nombre: string;
  usuario: string;
  rol: string;
}

export default function Dashboard() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Obtener información del usuario del localStorage
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
    setLoading(false);
  }, []);

  const handleLogout = () => {
    // El logout se maneja en el Header
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Cargando...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md w-full">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">
              No autenticado
            </h2>
            <Button onClick={() => window.location.reload()}>
              Ir al Login
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // Datos de ejemplo para las estadísticas
  const stats = [
    { label: 'Mesas Activas', value: '8', color: 'bg-blue-500' },
    { label: 'Pedidos Pendientes', value: '12', color: 'bg-yellow-500' },
    { label: 'Ventas del Día', value: '$1,250', color: 'bg-green-500' },
    { label: 'Personal Activo', value: '5', color: 'bg-purple-500' },
  ];

  // Datos de ejemplo para la tabla
  const tableData = [
    ['Mesa 1', 'En proceso', 'Juan Pérez', '$45.00'],
    ['Mesa 3', 'Disponible', '-', '$0.00'],
    ['Mesa 5', 'Esperando pago', 'María García', '$78.50'],
    ['Mesa 7', 'En proceso', 'Carlos López', '$120.00'],
  ];

  return (
    <Layout 
      userName={user.nombre} 
      userRole={user.rol} 
      onLogout={handleLogout}
    >
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
          <Badge variant="success">Sistema Activo</Badge>
        </div>

        {/* Estadísticas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat, index) => (
            <Card key={index} className="hover:shadow-lg transition">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">{stat.label}</p>
                  <p className="text-2xl font-bold text-gray-800 mt-1">{stat.value}</p>
                </div>
                <div className={`w-12 h-12 ${stat.color} rounded-full flex items-center justify-center`}>
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Tabla de mesas */}
        <Card title="Estado de Mesas">
          <Table 
            headers={['Mesa', 'Estado', 'Mesero', 'Total']}
            data={tableData}
            paginate={true}
            pageSize={5}
          />
        </Card>

        {/* Acciones rápidas */}
        <Card title="Acciones Rápidas">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button variant="primary" className="w-full">
              Nuevo Pedido
            </Button>
            <Button variant="secondary" className="w-full">
              Ver Reportes
            </Button>
            <Button variant="success" className="w-full">
              Gestionar Inventario
            </Button>
          </div>
        </Card>
      </div>
    </Layout>
  );
}