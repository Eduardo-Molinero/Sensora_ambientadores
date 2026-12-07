# Inicio de sesión y clientes en Supabase

La aplicación usa el proyecto existente SENSORA-BUSINESS. No crea otro proyecto ni incluye una clave `service_role`.

## Activación

1. Revisa y ejecuta en orden `supabase/migrations/20261118_001_sensora_profiles_and_clients.sql` y `supabase/migrations/20261123_002_sensora_installations.sql` en el SQL Editor del proyecto. Son migraciones aditivas: crean las tablas de perfiles, clientes e instalaciones con RLS, sin modificar ni eliminar las tablas existentes.
2. En **Authentication > Users**, crea las cuentas de `TEST_CREDENTIALS.md` con sus contraseñas y confirma los emails si el proyecto lo requiere. No hay registro público desde la app.
3. En el SQL Editor, ejecuta esto para asignar el rol a cada usuario creado:

```sql
insert into public.sensora_profiles (user_id, role, full_name)
select id, 'administrador', 'Administrador de prueba'
from auth.users
where email = 'admin.pruebas@sensora.test'
on conflict (user_id) do update set role = excluded.role, full_name = excluded.full_name;

insert into public.sensora_profiles (user_id, role, full_name)
select id, 'comercial', 'Comercial de prueba'
from auth.users
where email = 'comercial.pruebas@sensora.test'
on conflict (user_id) do update set role = excluded.role, full_name = excluded.full_name;

insert into public.sensora_profiles (user_id, role, full_name)
select id, 'cliente', 'Cliente de prueba'
from auth.users
where email = 'cliente.pruebas@sensora.com'
on conflict (user_id) do update set role = excluded.role, full_name = excluded.full_name;
```

Los roles permitidos son `administrador`, `comercial` y `cliente`. El primer administrador debe quedar provisionado por el propietario del proyecto desde el SQL Editor.

4. Crea clientes en `sensora_clients`. Asigna `commercial_user_id` y `client_user_id` usando UUIDs de usuarios que ya tengan sus perfiles.
5. Crea `.env` a partir de `.env.example` y complétalo con la URL del proyecto y su clave pública (anon/publishable). `.env` está excluido de Git. Nunca pongas una clave `service_role` en una variable `EXPO_PUBLIC_*` ni la compartas por el chat.
6. Reinicia Expo. Si no hay URL y clave configuradas, las entradas siguen siendo de demostración local.

## Alcance actual

El login real comprueba el rol de `sensora_profiles` después de autenticar con Supabase. RLS limita la lectura de clientes e instalaciones al administrador, comercial asignado o cliente vinculado. Las nuevas instalaciones se guardan en `sensora_installations` y son creadas por el comercial asignado.

## Pedidos de aromas

Ejecuta las migraciones de pedidos `003`, `004`, `005` y `006` en orden en el SQL Editor del proyecto, después de las migraciones anteriores. El stock inicial es cero para evitar mostrar existencias inventadas. El administrador debe registrar las unidades reales desde **Menú > Catálogo** para habilitar pedidos.

Ejecuta también `supabase/migrations/20261203_011_fragrance_order_batches.sql` después de la migración 010. El catálogo del cliente permite acumular varios aromas y cantidades disponibles en una cesta; al confirmar, la base de datos reserva todas las unidades de manera atómica y crea un único pedido con varias líneas, por lo que el comercial recibe una sola notificación con el detalle completo. Los pedidos individuales anteriores se conservan como pedidos de una línea. Cada pedido requiere una indicación de dónde colocar los aromas y un comercial asignado. Las notificaciones se actualizan en el panel comercial mientras la aplicación está abierta; no son notificaciones push del dispositivo.

Ejecuta `supabase/migrations/20261207_012_add_fragrance_stock.sql` para que el administrador añada unidades al stock actual desde el catálogo. La función valida el rol y suma las unidades de forma atómica; el campo de entrada vuelve a cero después de cada operación.

## Gestión de accesos de clientes

Ejecuta `supabase/migrations/20261125_007_admin_client_accounts.sql` y despliega la función `supabase/functions/manage-client-users` en el mismo proyecto. La función usa la clave de servicio proporcionada al entorno de Supabase y verifica la sesión y el rol de administrador en cada solicitud. Nunca incluyas esa clave en la aplicación web ni en variables `EXPO_PUBLIC_*`.

En **Administrador > Más > Configuración** se pueden crear accesos para clientes nuevos o existentes, editar sus datos y eliminar el acceso. Eliminar un acceso conserva la ficha, instalaciones y pedidos del cliente. El teléfono es de contacto, no habilita el acceso por SMS. Los correos se confirman al crear o cambiar el acceso y las contraseñas no se envían automáticamente: el administrador debe verificar el correo y facilitar la contraseña por un canal seguro.

Las cuentas de prueba no son adecuadas para producción. Cambia las contraseñas débiles, especialmente la del administrador. La aplicación todavía no incluye un desafío MFA, por lo que hay que implementarlo antes de exigir MFA para el acceso administrativo.

## Solicitudes por cliente

Ejecuta `supabase/migrations/20261201_008_sensora_client_requests.sql` después de las migraciones anteriores. La tabla `sensora_client_requests` guarda cada solicitud con el ID del cliente, la instalación y el usuario comercial asignado. El cliente crea solicitudes mediante la función `sensora_create_client_request`, que obtiene el cliente desde la sesión autenticada y verifica que la instalación le pertenezca; el navegador no puede elegir otro `client_id` ni comercial.

RLS limita la lectura a administradores, al comercial asignado y al propio cliente. El comercial solo puede cambiar el estado, y el cliente puede eliminar únicamente solicitudes propias que sigan pendientes. El panel del cliente carga sus instalaciones y solicitudes desde Supabase; el panel comercial muestra las solicitudes asignadas. Las cuentas nuevas siguen creándose desde **Administrador > Más > Configuración** mediante la función segura `manage-client-users`: Supabase Auth crea el usuario y el perfil/ficha de cliente conserva sus relaciones en la base de datos. No se deben insertar contraseñas ni usuarios de Auth directamente desde el navegador.

Cada ficha puede tener un único acceso cliente vinculado. Para fichas ya existentes sin acceso, usa **Administrador > Más > Configuración > Crear acceso**; cada cliente inicia sesión con su propio correo y contraseña. Ya dentro de la app, el cliente puede abrir **Cuenta** y cambiarla verificando primero la contraseña actual. La aplicación no muestra ni almacena las contraseñas en las fichas de clientes.
