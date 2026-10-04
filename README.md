# ARGENPADEL PILOTO

[![Main Integrity Check](https://github.com/BRICO92/argenpadel-piloto/actions/workflows/main-integrity.yml/badge.svg?branch=main)](https://github.com/BRICO92/argenpadel-piloto/actions/workflows/main-integrity.yml)

Proyecto piloto de ARGENPADEL.

Base de datos: Supabase.
Despliegue previsto: Vercel.

## Control de calidad de Main

El workflow **Main Integrity Check** valida la rama `main` de forma independiente de los Pull Requests. Se ejecuta automáticamente después de cada actualización de `main` y también puede iniciarse manualmente desde **GitHub → Actions → Main Integrity Check → Run workflow**.

El control ejecuta pruebas unitarias y auditoría, build de producción y pruebas E2E con Playwright. El badge de arriba muestra el estado de la última ejecución de la rama principal.
