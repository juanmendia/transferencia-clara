# Transferencia Clara

Portal web de **Transferencia Clara**, un servicio privado de acompañamiento y guía para particulares de Santa Rosa, La Pampa, que venden o compran un auto o una moto usada y quieren hacer la transferencia digital.

Transferencia Clara **no es un sitio oficial** de RUNA, del Ministerio de Justicia ni de ningún organismo público. No hace el trámite en nombre del cliente. Cada persona entra con su propia identidad y firma con su propia firma digital.

Este repositorio está preparado para:

1. Correr en local con Node.js, sin servicios externos.
2. Guardar cuentas, avance, consultas y capturas en **Supabase** cuando configures las variables de entorno.
3. Importarse en **Vercel** como sitio con frontend estático y una función serverless.

## Qué incluye

- Identidad visual: logo de aro abierto con tilde, paleta terracota y fuentes locales Source Serif 4 y Source Sans 3
- Páginas públicas: inicio, cómo funciona, firma digital, checklist, preguntas frecuentes, contacto y aviso legal
- Portal: `/registro`, `/ingresar` y `/mi-transferencia`
- Asistente de 6 pasos, con preguntas Sí/No, firma digital en Santa Rosa, mensaje para la otra parte, guía del vendedor, calculadora 0,80% vs 1% y seguimiento
- Cajón de ayuda y consultas en cada paso
- Panel de operador en `/panel`

## Aclaraciones que el sitio mantiene

- RUNA Ciudadano arranca el **4/1/2027**. El arancel digital informado es **0,80%** del valor del vehículo, según la Resolución 586/2026, frente al **1%** del registro presencial.
- La firma digital en Santa Rosa se saca con turno presencial. El Ministerio de Conectividad y Modernización, en Juan B. Justo 382, la tramita sin costo según su guía oficial. El Colegio de Escribanos, en 25 de Mayo 434, informa el arancel por correo al pedir turno.
- El acompañamiento se hace en el portal. El precio del servicio figura como **Precio a definir**.

## a) Cómo correrlo en local

Necesitás [Node.js](https://nodejs.org/) 18 o superior.

```bash
npm install
npm run dev
```

También podés usar `npm start`. Después abrí [http://localhost:3000](http://localhost:3000).

Sin variables de Supabase, las cuentas, el avance y las consultas se guardan en `data/*.json` y las capturas en `uploads/`. Esos archivos no se suben al repositorio.

Si no definís `SESSION_SECRET`, en local se genera un secreto temporal en memoria para esa ejecución. No se escribe `secreto.txt`.

### Cuentas de prueba (solo modo demo o local)

Estas cuentas existen únicamente cuando `DEMO_MODE=true` o cuando no hay Supabase configurado y el sitio no corre en producción:

- Cliente demo: `demo@transferenciaclara.com.ar` / `demo1234`
- Operador demo: `operador@transferenciaclara.com.ar` / `operador1234`

En `/ingresar` aparece el botón para entrar con la cuenta demo solo en ese modo.

Con el sitio local levantado:

```bash
npm run probar
```

También podés correr la prueba de punta a punta, que levanta el servidor sola:

```bash
npm run e2e
npm run verificar
```

## b) Crear el proyecto en Supabase y ejecutar el esquema

1. Entrá a [https://supabase.com](https://supabase.com) y creá un proyecto.
2. Abrí **SQL Editor**.
3. Pegá y ejecutá el contenido completo de [`supabase/schema.sql`](supabase/schema.sql).
4. Confirmá que existan las tablas `usuarios`, `avance_wizard`, `conversaciones`, `mensajes` y `solicitudes`, y el bucket privado `capturas`.
5. En **Project Settings → API** copiá:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` `secret` → `SUPABASE_SERVICE_ROLE_KEY`

La service role key queda solo en el servidor. No la pongas en el frontend ni en el repositorio.

El esquema activa RLS y no deja políticas públicas. El servidor escribe y lee con la service role key.

## c) Importar este repo en Vercel y cargar las variables

1. En [https://vercel.com](https://vercel.com) elegí **Add New → Project** e importá `juanmendia/transferencia-clara`.
2. Dejá el framework en **Other**. El comando de build puede ser `npm run build`.
3. En **Environment Variables** cargá, como mínimo:

| Variable | Obligatoria en Vercel | Para qué sirve |
| --- | --- | --- |
| `SESSION_SECRET` | Sí | Firma la cookie de sesión. Usá un valor largo y aleatorio. |
| `SUPABASE_URL` | Sí, para persistir datos | URL del proyecto de Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí, para persistir datos | Clave de servidor. Omite RLS. |
| `DEMO_MODE` | Recomendado `false` | Si queda en `true`, se habilitan las cuentas demo. |
| `OPERADOR_CORREO` | Sí, para usar `/panel` | Correo del operador de producción. |
| `OPERADOR_CLAVE` | Sí, para usar `/panel` | Contraseña del operador, de 8 caracteres o más. |
| `OPERADOR_NOMBRE` | No | Nombre visible del operador. |
| `SUPABASE_ANON_KEY` | No | El servidor no la necesita si ya cargaste la service role key. |
| `SUPABASE_BUCKET` | No | Por defecto `capturas`. |
| `TRANSFERENCIA_CLARA_MODELO_URL` | No | Si queda vacía, las consultas las responde el operador. |

4. Desplegá. Vercel sirve las rutas con `vercel.json` y `api/index.js`.
5. En producción el secreto de sesión se lee **solo** desde `process.env.SESSION_SECRET`. Si falta, el sitio no firma sesiones.

Las cuentas demo no se crean en Vercel salvo que pongas `DEMO_MODE=true` a propósito. Para el panel, usá el operador definido en las variables de entorno.

## Variables de entorno

Están listadas, con explicación, en [`.env.example`](.env.example). Copiá ese archivo a `.env` solo en tu máquina. `.env` está bloqueado por `.gitignore`.

## Persistencia

| Entorno | Dónde se guarda |
| --- | --- |
| Local, sin Supabase | `data/*.json`, `uploads/` o memoria si el disco no admite escritura |
| Vercel + Supabase | Tablas de Postgres y bucket `capturas` |
| Vercel sin Supabase | Memoria o `/tmp` de la función: sirve solo para una prueba, no para uso real |

## Aviso

Transferencia Clara es un servicio privado de acompañamiento y guía. No reemplaza la intervención de cada parte. Los textos son orientativos: confirmá siempre lo que muestre la plataforma oficial al momento de hacer el trámite.
