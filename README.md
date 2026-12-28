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

## v10 — Captura móvil y diseño adaptable
- Dos controles nativos: **Tomar foto** (solicita cámara trasera con HTML Media Capture; el navegador decide si abre cámara o selector) y **Seleccionar fotos o archivos** (galería/archivos, selección múltiple). También funciona el selector en escritorio. No se requiere app nativa ni permisos persistentes.
- La cola local permite tomar varias fotos consecutivamente, reordenar, quitar, guardar juntas y conservar pendientes si alguna carga falla. Se confirma antes de cambiar de semana con fotos seleccionadas. No se sobrescriben páginas existentes. Tras un error de red, verifica las páginas guardadas antes de reintentar.
- Formatos JPG/PNG/WebP/HEIC/HEIF si el navegador puede decodificar; se conserva la imagen original hasta 10 MiB. Para imágenes mayores, se solicita confirmación para guardar una copia JPEG optimizada de hasta 4800 px, máximo 12 megapíxeles y 10 MiB. La vista previa privada sigue siendo de hasta 2.5 MiB. Si un dispositivo no decodifica HEIC, usa cámara en formato más compatible/JPEG o selecciona una copia JPG.
- Diseño fluido desde pantallas pequeñas: controles táctiles, menú adaptable, formularios apilados, textos legibles y tablas con desplazamiento interno. Conserva ES/EN, OCR, historial, Excel y seguridad.
- Recomendado Safari actualizado en iPhone/iPad y Chrome actualizado en Android/tabletas; no se puede garantizar cualquier versión antigua de navegador/sistema operativo. Si el control de captura no está disponible, toma fotos con la cámara del dispositivo y usa el selector de archivos. No se garantiza OCR en equipos con poca memoria.
- Pruebas unitarias: `node tests/mobile-check.cjs` (cola, controles, límites, semana, ES/EN). Prueba de navegador aislada: `node tests/mobile-browser-check.cjs` (requiere Playwright + Chromium instalado; CHROMIUM_PATH opcional; no conecta a Supabase). Probar cámara física y HEIC en iPhone/iPad y Android antes de declarar matriz de compatibilidad certificada.
