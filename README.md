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

## v9 — ES | EN interactivo
El selector aparece en inicio de sesión, barra superior, recuperación de contraseña y diálogos. Cambia la interfaz de inmediato, sin recargar ni modificar los datos. La preferencia se guarda localmente en el navegador (no sincroniza por cuenta). Los textos de interfaz, controles, mensajes comunes, estados calculados y encabezados/etiquetas de Excel se traducen; nombres de productos, variantes, condiciones, texto impreso, códigos y precios permanecen como se registraron. Los errores originales de un proveedor externo sin equivalencia pueden mostrarse en su idioma original.
El motor OCR sigue leyendo el flyer en inglés como en v8; el selector cambia la presentación, no el modelo de reconocimiento. No se modifica PostgreSQL, RLS, Auth ni los registros existentes.
