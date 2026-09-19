#!/usr/bin/env bash

# ==============================================================================
# Orquestador de Desarrollo: Restaurante La Palma Sola
# Inicia simultáneamente Backend (API + WebSockets) y Frontend (Vite + React)
# ==============================================================================

set -e

echo "🌴 Iniciando Restaurante La Palma Sola..."
echo "📡 Backend: http://localhost:3001"
echo "💻 Frontend: http://localhost:3000 (Next.js 16)"
echo "Presiona Ctrl+C para detener ambos servicios."
echo ""

npm run dev
