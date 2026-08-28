# MiGaraje — guía para subirla gratis

## 1. Crear el proyecto de Firebase (backend gratis)
1. Ve a https://console.firebase.google.com y crea un proyecto nuevo (nómbralo MiGaraje).
2. En el menú lateral entra a **Compilación > Authentication** > pestaña "Sign-in method" > habilita **Correo electrónico/contraseña**.
3. Entra a **Compilación > Firestore Database** > **Crear base de datos** > modo producción > elige una región cercana (ej. us-central).
4. Dentro de Firestore, pestaña **Reglas**, pega el contenido del archivo `firestore.rules` de esta carpeta y publica.
5. Ve a **Configuración del proyecto** (ícono de engranaje) > baja hasta "Tus apps" > clic en el ícono `</>` (Web) > registra la app (nombre: MiGaraje) > copia el objeto `firebaseConfig` que te muestra.
6. Abre `src/firebase.js` en este proyecto y reemplaza los valores de ejemplo con los que copiaste.

## 2. Preparar el proyecto en tu computador
1. Instala Node.js si no lo tienes: https://nodejs.org (versión LTS).
2. Descomprime esta carpeta.
3. Abre una terminal dentro de la carpeta `migaraje-app` y ejecuta:
   ```
   npm install
   npm run dev
   ```
4. Abre la URL que te muestre (normalmente http://localhost:5173) para probarla en tu computador antes de subirla.

## 3. Subir a un hosting gratis (Vercel, recomendado)
1. Crea una cuenta gratis en https://vercel.com (puedes entrar con GitHub).
2. Sube esta carpeta a un repositorio de GitHub (o usa "Deploy" arrastrando la carpeta si Vercel te lo permite).
3. En Vercel: **Add New Project** > selecciona el repositorio > Vercel detecta automáticamente que es un proyecto Vite > clic en **Deploy**.
4. En unos minutos te da una URL pública tipo `migaraje-app.vercel.app`. Ábrela en tu celular y listo, ya está en línea.

### Alternativa: Netlify
1. Crea cuenta gratis en https://netlify.com.
2. Ejecuta `npm run build` en tu computador (genera la carpeta `dist`).
3. Arrastra la carpeta `dist` a la página de Netlify (sección "Deploys" > "Drag and drop").
4. Te da una URL pública al instante.

## 4. Cambiar el nombre del dominio (opcional)
Tanto Vercel como Netlify te dejan cambiar el subdominio gratis, por ejemplo `migaraje.vercel.app`, desde la configuración del proyecto ("Domains" / "Site settings").

## Notas
- El login ahora usa **correo electrónico real** (no solo un usuario), porque así Firebase puede enviar el enlace de "recuperar contraseña" de verdad.
- El nombre que ingresas como "Usuario" al registrarte es el que se muestra arriba después de iniciar sesión (ej. Tarena).
- Cada cuenta ve únicamente sus propios vehículos.
- El plan gratis de Firebase (Spark) alcanza sin problema para uso personal o de un taller pequeño.
