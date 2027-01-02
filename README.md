# 🐾 Libreta de Mascotas

Libreta de salud para mascotas: datos, vacunas, desparasitación, peso, citas, medicamentos, alergias y cirugías, pendientes, documentos con fotos y PDF (imprimir). Todo en español.

Es una página estática (HTML, CSS y JS, sin build). Los datos se guardan en el celular (localStorage `libretaMascotas_v1`) y se pueden respaldar e importar como archivo .json. Se publica en GitHub Pages o Cloudflare Pages (preset None, output `/`). Después de cada cambio hay que subir `?v=N` en `index.html`.

## Nube opcional (Supabase)

Si entrás con tu cuenta (botón ☁ arriba), la libreta y las fotos se guardan en la nube y podés verlas desde otro celular o navegador. Sin sesión, la app funciona igual que siempre, solo en este aparato.

- Los datos van en la tabla `lm_libreta` (una fila por persona) y las fotos en el bucket privado `libreta-mascotas`. Cada cuenta solo ve lo suyo.
- Las fotos se suben a la nube y se guardan también en este celular (IndexedDB) para verlas sin internet.
- Los cambios se suben solos unos segundos después de guardar, al volver la conexión y al volver a abrir la pestaña.
- El respaldo .json incluye las fotos de la nube dentro del archivo. Si alguna no está en el celular y no hay internet, la app te avisa antes de descargar.
- El proyecto de Supabase se comparte con Noctis. El esquema de la libreta no toca ninguna tabla de Noctis. En la app solo va la llave pública (anon). Nunca uses la llave `service_role`.

### Estados del botón ☁

- ☁ Entrar: no hay sesión.
- ☁ ✓: todo sincronizado.
- ☁ …: sincronizando.
- ☁ ⏳: hay cambios pendientes de subir.
- ☁ 📴: sin conexión, se sincroniza cuando vuelva.
- Con error, tocá el botón para ver el mensaje.

## Pasos para Nancy

1. Entrá a Supabase, abrí **SQL Editor** y tocá **New query**. Pegá todo el contenido del archivo `supabase/libreta_schema.sql` y tocá **Run**. Se puede correr más de una vez sin problema.
2. En Supabase andá a **Authentication > Users > Add user > Create new user**. Escribí tu correo y una contraseña, y marcá **Auto Confirm User**.
3. Abrí la app y tocá el botón **☁ Entrar**. Iniciá sesión con ese correo y esa contraseña.
4. Esperá a que el botón diga **☁ ✓**. Si tenías fotos en el celular, se suben una por una (verás "Subiendo fotos 1/N").
5. Para probar, abrí la app en otro navegador o celular, entrá con la misma cuenta y fijate que aparezcan tus mascotas y fotos.

## Limitaciones conocidas

- Toda la libreta es un solo JSON por cuenta. Si editás en dos aparatos a la vez, gana el último que guarde, y lo que pierde queda en una copia de seguridad (`antes_nube`, una sola ranura, se libera a los 7 días). Si no hay espacio para esa copia, no se sincroniza y se muestra un error. Si entrás con otra cuenta en un celular con datos de la anterior, te pide confirmación antes de mezclarlos. Las fotos en formato no compatible (no jpeg/png/webp) quedan solo en el celular. La primera vez que vinculás un aparato con datos, se fusionan por mascota.
- Al quitar una foto, el archivo queda en la nube (no se borra).
- Al cerrar sesión se invalida la sesión en el servidor; los datos y las fotos ya vistas quedan en el celular. Las fotos que solo estén en la nube no se ven hasta volver a entrar.
- No hay recuperación de contraseña desde la app.
- No se actualiza en tiempo real: se refresca al sincronizar o al volver a la pestaña.
- Fotos jpeg, png o webp de hasta 10 MB.
- Pendiente: notificaciones push.

## Pruebas

Las dependencias (jsdom, fake-indexeddb) están fuera del repo:

```
NODE_PATH=/projects/sandbox/nube-test-env/node_modules node tests/humo.test.js
NODE_PATH=/projects/sandbox/nube-test-env/node_modules node tests/nube.test.js
```

Nota para Nancy: en el panel de Supabase (Authentication) conviene desactivar el registro público de usuarios, porque la llave anon es pública.
