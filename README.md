<div align="center">
  <img width="80" alt="StockHub ERP" src="https://github.com/user-attachments/assets/02dfce7d-2345-4bff-99ec-a6da0e4f66c4" />
  <h1>StockHub ERP</h1>
  <p><strong>Sistema de gestión de inventario multi-bodega y Punto de Venta (POS) de alta consistencia.</strong></p>

  <p>
    <a href="https://stockhub-preview.vercel.app/"><img src="https://img.shields.io/badge/Demo-En%20Vivo-000000?style=flat-square&logo=vercel&logoColor=white" alt="Demo en Vivo" /></a>
    <img src="https://img.shields.io/badge/Versión-1.0.0-1E293B?style=flat-square" alt="Versión" />
    <img src="https://img.shields.io/badge/Estado-MVP%20Finalizado-059669?style=flat-square" alt="Estado" />
    <img src="https://img.shields.io/badge/Node.js-20%20LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20" />
    <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 18" />
    <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7" />
  </p>

  <p>
    <a href="https://stockhub-preview.vercel.app/"><strong>¡Probar Demo!</strong></a>
     · 
    <a href="https://github.com/bellybelly21/stockhub/wiki">Documentación (Wiki)</a>
     · 
    <a href="https://github.com/bellybelly21/stockhub/releases">Releases</a>
     · 
    <a href="https://github.com/users/bellybelly21/projects/2">Backlog del proyecto</a>
     · 
    <a href="https://github.com/users/bellybelly21/projects/3">Plan de mantención del proyecto</a>
  </p>
</div>

<br />

<p align="center">
  <img height="90%" alt="Demo de stockhub" src="https://github.com/user-attachments/assets/3b48af78-a12c-4f35-bf39-3645d01e0485" />

</p>

---

## Demo Interactiva

Explora la interfaz y los flujos operativos directamente desde el navegador, sin necesidad de levantar servidores ni bases de datos:

👉 **[Abrir StockHub Demo — stockhub-preview.vercel.app](https://stockhub-preview.vercel.app/)**

- **Entorno autocontenido:** Desplegado en Vercel desde la rama aislada [`demo`](https://github.com/bellybelly21/stockhub/tree/demo) utilizando un almacén de datos en memoria que simula ventas en POS, movimientos de inventario, alertas de stock crítico y lectura de códigos de barras.
- **Reinicio en un clic:** Incluye la opción **Reiniciar demo** en el menú lateral para restaurar el catálogo y el stock inicial en cualquier momento.

---

## Descripción general

**StockHub ERP** centraliza la operación comercial y logística en tiempo real. Está diseñado para garantizar consistencia estricta de stock bajo concurrencia, trazabilidad auditable mediante un Kardex inmutable y despliegues automatizados en la nube.

### Capacidades principales

- **Punto de Venta (POS) y Concurrencia:** Flujo rápido en caja con control atómico de inventario y protección frente a condiciones de carrera (*race conditions*).
- **Inventario Multi-bodega:** Consulta de existencias globales y por sucursal, traspasos atómicos entre bodegas, alertas de stock crítico y recepción continua con lector de código de barras.
- **Seguridad y Auditoría:** Autenticación *stateless* (JWT + Refresh Tokens), control de acceso por roles (RBAC), revocación inmediata de sesiones y registros históricos protegidos a nivel de base de datos.
- **Reportería y Operación:** Dashboard ejecutivo, exportación de reportes en Excel (`.xlsx`), pipelines CI/CD segregados (QA y Producción) y respaldo cifrado automatizado.

---

## Documentación

Toda la documentación de instalación, arquitectura, endpoints y operación se mantiene actualizada en la **[GitHub Wiki](https://github.com/bellybelly21/stockhub/wiki)**:

| Sección | Contenido |
| :--- | :--- |
| **[Guía de Inicio Rápido](https://github.com/bellybelly21/stockhub/wiki/1.-Guía-de-inicio-rápido)** | Prerrequisitos (Node), instalación local, setup del .env y comandos de inicio |
| **[Arquitectura de Stockhub](https://github.com/bellybelly21/stockhub/wiki/2.-Arquitectura-de-Stockhub)** | Diagrama de componentes, esquema de base de datos (Prisma) y catálogo de servicios |
| **[Referencia de API REST](https://github.com/bellybelly21/stockhub/wiki/3.-API-Reference)** | Autenticación, listado de endpoints REST y respuestas HTTP estándar |
| **[DevOps, CI/CD y Entornos](https://github.com/bellybelly21/stockhub/wiki/4.-DevOps-y-CI-CD)** | Explicación profunda de los 3 workflows de GitHub Actions y configuración en Railway |
| **[Entornos y variables](https://github.com/bellybelly21/stockhub/wiki/5.-Entornos-y-variables)** | Configuración de QA y producción, secretos y dominios |
| **[Resultados de pruebas de calidad y testing](https://github.com/bellybelly21/stockhub/wiki/6.-Resultados-de-pruebas-de-calidad-y-testing)** | Historial de pruebas de carga, estrés y métricas de rendimiento |
| **[Runbooks](https://github.com/bellybelly21/stockhub/wiki/7.-Runbooks-(Operaciones))** | Guías de contingencia: restauración de DB, rotación de secretos y lectura de logs |

---

## Entornos

QA y Producción comparten una arquitectura idéntica en frontend y backend (`stockhub-frontend` y `stockhub`), operando en Railway con **bases de datos PostgreSQL y secretos completamente aislados**. Adicionalmente, la rama `demo` mantiene una vista previa estática en Vercel. Los push directos a `main` están bloqueados en el repositorio.

| Entorno | Flujo Git / Disparador | URL | Propósito |
| :--- | :--- | :--- | :--- |
| **Demo (Preview)** | `Push` a rama `demo` (despliegue automático en Vercel) | [`stockhub demo`](https://stockhub-preview.vercel.app/) | Vista previa pública e interactiva con estado simulado en memoria, sin dependencias de servidor. |
| **QA (Pruebas)** | `Push` a rama `qa` (automático tras `ci-checks`) |  [`stockhub QA`](https://stockhub-frontend-qa.up.railway.app) | Validación funcional, integración y pruebas automatizadas de Apache JMeter. |
| **Producción** | PR `qa → main` aprobado + merge + aprobación manual (`environment: production`) |  [`stockhub ERP`](https://stockhub-erp.up.railway.app) | Entorno estable para operación comercial con BD independiente. |

## Flujo de Despliegue

El proyecto cuenta con **3 workflows en `.github/workflows/`**:

1. **Deploy App to Railway (`deploy.yml`):** Ejecuta validación de compilación (`ci-checks`) en PRs y pushes. Despliega automáticamente backend y luego frontend a **QA** tras cada `push` a `qa`. Al aprobar y fusionar un PR `qa → main`, pausa el pipeline exigiendo aprobación manual en `environment: production` antes de desplegar a **Producción**.
2. **Load Testing (`load-testing.yml`):** Se dispara automáticamente tras un `Deploy App to Railway` exitoso en `qa` o `pull_request` (o manualmente vía `workflow_dispatch`). Ejecuta Apache JMeter 5.6.3 contra `QA_API_HOST` y guarda el reporte HTML por 14 días (nunca ataca Producción).
3. **DB Backup Producción (`db-backup.yml`):** Workflow programado cada 8 horas UTC (RPO 8 h / RTO 4 h) con `pg_dump` sobre SSL, cifrado 7-Zip AES-256 (`-mhe=on`) y firma `sha256sum` (retención 7 días). 

---

## Autoras

- <a href="https://github.com/bellybelly21"><strong>Sybella Sandoval</strong></a>
- <a href="https://github.com/naayareett"><strong>Nayaret Espinoza</strong></a>
- <a href="https://github.com/carolina123098"><strong>Carolina Acevedo</strong></a>
