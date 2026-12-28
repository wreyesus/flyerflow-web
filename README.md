# FlyerFlow Cloud · Key Food
Aplicación web privada para archivar flyers por semana, consultar y revisar especiales, y exportar listas Excel. Se ejecuta en GitHub Pages: https://wreyesus.github.io/flyerflow-web/.

## v8 — Historial avanzado
- Conserva semanas y fechas de vigencia; no elimina fotografías ni ofertas.
- Consulta por período, departamento y producto. Exportación histórica XLSX con semana inicial y vencimiento (independiente de la exportación operativa).
- Comparación de dos semanas: coincidencia por código POS verificado o descripción exacta, presentación, departamento y unidad. Coincidencias no verificadas son provisionales. No calcula variaciones si cambian las reglas, unidades o cantidades promocionales, falta un precio o hay ambigüedad.
- Muestra almacenamiento de la cuenta y permite abrir semanas anteriores desde el historial. Las fotos privadas se descargan desde la página original.

## v7 — Procesar flyer
Reconocimiento OCR local y gratuito con Tesseract.js; las propuestas de productos y precios se revisan y seleccionan antes de guardarse. Puede tener lecturas incompletas. No sobrescribe páginas con ofertas existentes; no determina códigos POS automáticamente.

## Seguridad
El backend Supabase requiere cuentas autorizadas; los usuarios regulares no administran cuentas. Fotos, ofertas, códigos y sesiones permanecen en almacenamiento y base de datos privados. La clave de Supabase del cliente es publicable (no privilegiada); las claves secretas se mantienen en el servidor. No hay API de Gemini ni datos de producción en este repositorio. No modifica SAP ni el POS.
