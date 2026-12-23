# Guía de Despliegue de ENTNotes en AWS Amplify + DynamoDB

Sigue estos 5 pasos para tener **ENTNotes** publicado en Internet con HTTPS, login privado, sincronización PC ↔ Celular y PWA instalable en iPhone y Android.

---

## Paso 1 — Crear la tabla en Amazon DynamoDB (2 minutos)
1. En la consola de AWS (región **`us-east-1`**), abre **DynamoDB** → **Tablas (Tables)** → **Crear tabla (Create table)**.
2. Configura exactamente estos valores:
   - **Nombre de tabla:** `entnotes-consultations`
   - **Clave de partición (Partition key):** `pk` (tipo **Cadena / String**)
   - **Clave de ordenación (Sort key):** `sk` (tipo **Cadena / String**)
   - **Configuración de tabla:** *Configuración predeterminada* (o **Bajo demanda / On-demand** para pagar solo por uso — costo prácticamente cero para uso médico individual).
3. Haz clic en **Crear tabla**.

---

## Paso 2 — Agregar permisos de DynamoDB a tu usuario IAM `clinica-scribe-orl`
1. En **IAM → Usuarios → `clinica-scribe-orl` → Permisos**, agrega (o actualiza) tu política con estos permisos de DynamoDB además de Comprehend Medical, Translate y Bedrock:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "ClinicaScribeORL",
         "Effect": "Allow",
         "Action": [
           "comprehendmedical:DetectEntitiesV2",
           "comprehendmedical:InferICD10CM",
           "comprehendmedical:InferRxNorm",
           "comprehendmedical:InferSNOMEDCT",
           "comprehendmedical:DetectPHI",
           "translate:TranslateText",
           "bedrock:InvokeModel",
           "dynamodb:GetItem",
           "dynamodb:PutItem",
           "dynamodb:Query",
           "dynamodb:DeleteItem"
         ],
         "Resource": "*"
       }
     ]
   }
   ```

---

## Paso 3 — Subir el proyecto a un repositorio PRIVADO en GitHub
*(Tu archivo `.env.local` está en `.gitignore`, así que tus claves nunca se subirán a GitHub).*

1. Crea un repositorio **Privado** nuevo en GitHub (ej. `entnotes`).
2. Desde una terminal en `C:\Users\drpac\.gemini\antigravity\scratch\clinica-scribe`:
   ```powershell
   git init
   git add .
   git commit -m "ENTNotes webapp ORL lista para AWS Amplify"
   git branch -M main
   git remote add origin https://github.com/TU_USUARIO/entnotes.git
   git push -u origin main
   ```

---

## Paso 4 — Desplegar en AWS Amplify (HTTPS automático)
1. En la consola de AWS (`us-east-1`), abre **AWS Amplify** → **Crear nueva aplicación (Create new app)** → **GitHub**.
2. Autoriza GitHub y selecciona tu repositorio privado `entnotes` y la rama `main`.
3. Amplify detectará automáticamente Next.js y el archivo `amplify.yml` incluido en el proyecto.
4. En **Configuración avanzada → Variables de entorno (Environment variables)** agrega estas 7 variables *(usamos el prefijo `ENTNOTES_` porque Amplify reserva `AWS_`)*:

   | Variable | Valor |
   | :--- | :--- |
   | `ENTNOTES_AWS_REGION` | `us-east-1` |
   | `ENTNOTES_AWS_ACCESS_KEY_ID` | Tu Access Key ID de `clinica-scribe-orl` |
   | `ENTNOTES_AWS_SECRET_ACCESS_KEY` | Tu Secret Access Key |
   | `ENTNOTES_BEDROCK_MODEL_ID` | `us.amazon.nova-pro-v1:0` |
   | `ENTNOTES_DYNAMODB_TABLE` | `entnotes-consultations` |
   | `ENTNOTES_USERNAME` | El usuario que quieras (ej. `drpaco`) |
   | `ENTNOTES_PASSWORD` | Una contraseña segura para entrar a ENTNotes |
   | `ENTNOTES_SESSION_SECRET` | Una frase aleatoria larga (32+ caracteres) |

5. Haz clic en **Guardar y desplegar (Save and deploy)**. En ~3 minutos tendrás tu URL segura `https://main.xxxx.amplifyapp.com` (y si quieres, en *Dominios personalizados* puedes conectar tu propio dominio).

---

## Paso 5 — Instalar ENTNotes en tu teléfono (iPhone / Android)
1. Abre la URL `https://...amplifyapp.com` en tu celular e inicia sesión con tu usuario y contraseña.
2. **En iPhone (Safari):** toca el botón **Compartir** (cuadrado con flecha arriba) → **Agregar a pantalla de inicio (Add to Home Screen)** → **Agregar**.
3. **En Android (Chrome):** toca el menú `⋮` → **Instalar aplicación / Agregar a pantalla principal**.

¡Listo! Tendrás el ícono de **ENTNotes** en tu teléfono y todas tus consultas, notas ORL, informes NFL/FEES y escalas se sincronizarán automáticamente con tu PC vía **Amazon DynamoDB**.
