import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Accesible desde el celular en la misma red Wi-Fi (http://<IP-del-PC>:5173)
  server: { host: true },
  preview: { host: true },
})
