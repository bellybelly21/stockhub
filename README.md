# StockHub ERP · Demo móvil (sin login ni backend)

Versión de demostración de **StockHub ERP** pensada para presentarse y operarse desde un **celular**.
Es 100 % frontend: no necesita PostgreSQL, Express ni variables de entorno. Todos los datos viven en el
`localStorage` del navegador y el diseño es el del proyecto original (misma paleta, tipografía y componentes).

- React 19 · TypeScript · Vite · Tailwind CSS v4 · React Router · Chart.js
- Sin pantalla de login: al abrir `/` se entra directo al sistema como **Administrador**.
- Selector rápido de rol (Administrador / Vendedor / Bodeguero) para mostrar el RBAC en vivo.

---

## 1. Ejecutar localmente

Requiere Node.js 20.19+ (o 22+).

```bash
npm install
npm run dev -- --host
```

Vite imprimirá algo como:

```
Local:   http://localhost:5173/
Network: http://192.168.1.25:5173/
```

### Abrirla desde el celular (misma red Wi-Fi)

1. Conecta el celular y el computador a la **misma red Wi-Fi**.
2. En el celular abre la URL **Network** (`http://<IP-del-PC>:5173`).
3. Si no carga, permite Node.js/Vite en el firewall del PC (red privada).

> La demo funciona también por HTTP en red local (incluye un polyfill de `crypto.randomUUID`, que los
> navegadores solo ofrecen en HTTPS/localhost).

### Build de producción

```bash
npm run build      # tsc -b && vite build  → carpeta dist/
npm run preview    # sirve dist/ en http://localhost:4173 (también con --host)
```

---

## 2. Desplegar gratis en 1 minuto

El proyecto ya incluye `vercel.json`, `netlify.toml` y `public/_redirects` para que **recargar cualquier
ruta** (`/sales`, `/inventory`…) no devuelva 404.

**Vercel**
1. Sube esta carpeta a un repositorio de GitHub (o usa `npx vercel` desde la carpeta).
2. *Add New → Project* → importa el repo. Vercel detecta Vite automáticamente.
3. *Deploy*. Obtendrás una URL `https://…vercel.app` (HTTPS: ideal para el celular).

**Netlify**
1. *Add new site → Import an existing project* (o arrastra la carpeta `dist/` tras `npm run build` a *Netlify Drop*).
2. Build command `npm run build`, publish directory `dist` (ya definidos en `netlify.toml`).

Abre la URL en el celular y, si quieres, usa *Añadir a pantalla de inicio* para verla como app.

---

## 3. Guion sugerido para la presentación (3-5 pasos)

1. **Dashboard (Administrador)** – Abre la URL: entra directo. Muestra los KPIs, las ventas de los últimos 7 días,
   top productos, distribución por bodega y alertas críticas. Anota "Ventas del día" y "Transacciones hoy".
2. **Cambia a Vendedor y vende** – Toca el selector de rol (arriba a la derecha) → *Vendedor*. En el POS usa
   **Simular escaneo** o los chips de productos rápidos, ajusta cantidades con `+ / −` y toca **Cobrar**
   en la barra inferior. Aparece el comprobante resumido.
3. **Vuelve a Administrador y comprueba la reactividad** – El Dashboard sube las ventas y transacciones; en
   *Stock crítico* aparecen/empeoran las alertas (ej. Mouse HP queda a un paso del umbral); el movimiento queda
   registrado. Prueba también *Reportes → Descargar .xlsx* (se genera un Excel real en el teléfono).
4. **Cambia a Bodeguero** – Solo ve Inventario, Productos, Entrada de mercancía y Transferencias. Registra una
   entrada (código de barras `7801234560003`, SKU-003) y haz un traspaso Norte → Central; el stock cambia en
   *Inventario* al instante.
5. **Repetir la demo** – Menú (☰ o **Más**) → **Reiniciar demo** (toca dos veces para confirmar). Restaura los
   datos semilla y vuelve al perfil Administrador.

---

## 4. Qué hay dentro

```
src/
  demo/            Capa de datos autónoma
    types.ts         Modelo (espejo del esquema Prisma)
    seed.ts          Datos semilla: 3 bodegas, SKU-001…008, usuarios, 7 días de ventas y Kardex
    mockStore.ts     Persistencia en localStorage + operaciones atómicas de stock/Kardex
    xlsx.ts          Generador .xlsx sin dependencias (estilos, fórmulas, filtros)
    demoUsers.ts     Perfiles/roles demo y rutas permitidas por rol
    polyfills.ts     crypto.randomUUID para HTTP en red local
  services/        Mismos contratos que la API real, ahora sobre el store local
  components/      MainLayout (+ BottomNav móvil), RoleSwitcher, ProtectedRoute…
  pages/           Las vistas originales (ajustadas para móvil sin cambiar el diseño)
```

### Datos semilla
- **Bodegas:** Central, Norte y Sur. **Usuarios:** `admin@stockhub.cl`, `vendedor@stockhub.cl`, `bodeguero@stockhub.cl`
  (+ 2 usuarios extra para que la lista no se vea vacía).
- **Productos:** `SKU-001` a `SKU-008` con precios en CLP y estados `ACTIVO`, `EN_OFERTA` e `INACTIVO`.
  El stock del seed original se conserva y se enriquece con existencias extra por bodega (para vender y traspasar).
- **Historial:** ~27 ventas y ~70 movimientos de Kardex repartidos en los últimos 7 días. Si abres la demo días
  después, el historial se corre hacia adelante para que "hoy" y los gráficos sigan vivos.

### Reactividad entre módulos
Venta (POS), entrada de mercancía, merma/ajuste, traspasos, productos y bodegas nuevas escriben sobre la misma
base local; Dashboard, Inventario, Stock crítico, Bodegas y Reportes la leen en cada carga.

### Diferencias deliberadas respecto al backend
- No hay autenticación: la "sesión" es el rol demo elegido (`localStorage`).
- Al **crear un producto** se crea además una fila de stock en 0 en la bodega del usuario activo, para que aparezca
  de inmediato en Inventario y Stock crítico (el backend real solo crea el producto).
- Los reportes `.xlsx` se generan en el navegador con las mismas columnas, KPIs y fórmulas que el backend.

> Para restaurar manualmente: DevTools → Application → Local Storage → borrar `stockhub_demo_db_v1` y `stockhub_demo_role_v1`.
