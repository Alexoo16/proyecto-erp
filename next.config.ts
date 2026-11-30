import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components desactivado a propósito: casi todas las pantallas dependen de la
  // sesión y de datos transaccionales que deben verse siempre en vivo (vacantes, cartelera).
  // Con el modelo clásico, leer cookies() vuelve dinámica la ruta sin pasos adicionales.
  cacheComponents: false,
  // La imagen Docker usa la salida «standalone» (servidor mínimo sin node_modules completo).
  // Se activa solo allí: en Windows puede requerir permisos para crear enlaces simbólicos.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
