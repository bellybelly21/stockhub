<div align="center">
  <img width="80" alt="StockHub ERP" src="https://github.com/user-attachments/assets/02dfce7d-2345-4bff-99ec-a6da0e4f66c4" />
  <h1>StockHub ERP</h1>
  <p><strong>Sistema de gestión de inventario multi-bodega y Punto de Venta (POS) de alta consistencia.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Versión-1.0.0--rc.1-1E293B?style=flat-square" alt="Versión" />
    <img src="https://img.shields.io/badge/Estado-MVP%20Finalizado-059669?style=flat-square" alt="Estado" />
    <img src="https://img.shields.io/badge/Node.js-20%20LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20" />
    <img src="https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL 18" />
    <img src="https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma 7" />
  </p>

  <p>
    <a href="https://github.com/bellybelly21/stockhub/wiki"><strong>Explorar la Documentación (Wiki)</strong></a>
     · 
    <a href="https://github.com/bellybelly21/stockhub/releases">Releases</a>
     · 
    <a href="https://github.com/users/bellybelly21/projects/2">Tablero del Proyecto</a>
  </p>
</div>

<br />

<!-- Reemplaza esta URL con tu captura principal del Dashboard o POS -->
<p align="center">
  <img height="90%" src="https://github.com/user-attachments/assets/3b5e13d2-687d-49fb-9055-78b608304463" alt="Vista principal de StockHub ERP" />


</p>

---

## Descripción general

**StockHub ERP** centraliza la operación comercial y logística en tiempo real. Está diseñado para garantizar consistencia estricta de stock bajo concurrencia, trazabilidad auditable mediante un Kardex inmutable y despliegues automatizados en la nube.

### Capacidades principales

* **Punto de Venta (POS) y Concurrencia:** Flujo rápido en caja con control atómico de inventario y protección frente a condiciones de carrera (*race conditions*).
* **Inventario Multi-bodega:** Consulta de existencias globales y por sucursal, traspasos atómicos entre bodegas, alertas de stock crítico y recepción continua con lector de código de barras.
* **Seguridad y Auditoría:** Autenticación *stateless* (JWT + Refresh Tokens), control de acceso por roles (RBAC), revocación inmediata de sesiones y registros históricos protegidos a nivel de base de datos.
* **Reportería y Operación:** Dashboard ejecutivo, exportación de reportes en Excel (`.xlsx`), pipelines CI/CD segregados (QA y Producción) y respaldo cifrado automatizado.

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

* **QA / Staging:** [stockhub-frontend-qa.up.railway.app](https://stockhub-frontend-qa.up.railway.app)
* **Producción:** [stockhub-erp.up.railway.app](https://stockhub-erp.up.railway.app) *(en etapa de Release Candidate — `v1.0.0-rc.1`)*
