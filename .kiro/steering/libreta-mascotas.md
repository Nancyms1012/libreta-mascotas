# Libreta de Mascotas (Nancy, Nancyms1012)
- Repo Nancyms1012/libreta-mascotas, rama main, push directo. Publicada en GitHub Pages: https://nancyms1012.github.io/libreta-mascotas/ (Nancy la activó desde el celular; plan futuro: pasar a Cloudflare Pages, preset None, output "/").
- HTML/CSS/JS estático (index.html, styles.css, app.js). localStorage "libretaMascotas_v1" = {mascotas:[{id, nombre, especie, raza, sexo, nac, color, chip, vet, nota, foto(base64 JPEG 300px), vacunas[], desparasitacion[], peso[], citas[], medicamentos[], salud[]}]}.
- Secciones definidas en objeto SEC de app.js (campos genéricos; campo "prox" genera pendiente rojo/amarillo ≤30 d/verde).
- Respaldo export/import JSON. Imprimir = window.print con CSS @media print.
- Subir ?v=N en index.html tras cada cambio. UI en español con voseo.
- Documentos y fotos (SEC.documentos, imgs[] JPEG 1400px q.72 via achicar()); portada tipo libreta 1 vez por sesión (sessionStorage lm_portada); tema en localStorage libretaMascotas_v1_tema.
- Ficha médica (sangre, castrado, fcast, tam, cronicas en PERFIL; fichaMedica()), castración con guiaCast() (AAHA 2019 perros por tamaño, gatos 4-5 m) + pendiente "Castración sugerida", pestaña Historial médico (historial()). Portada DESACTIVADA (no convenció a Nancy; función portada() sigue en app.js).
- Pendientes: probar en celular real, PDF (requiere nube), nube (Supabase/KV), notificaciones push.
