# Dream Lodge — Backend

API REST de **Dream Lodge**, plataforma de descubrimiento cultural personalizado. El backend integra múltiples catálogos (cine, música, literatura, arte visual y videojuegos), gestiona perfiles de usuario y ofrece recomendaciones y chat asistido por IA con Google Gemini.

## Características principales

- **Autenticación de usuarios**: registro, login JWT, OAuth con Google, verificación de email y recuperación de contraseña.
- **Obras culturales**: catálogo, favoritos, pendientes, vistos, dislikes y búsqueda de obras similares.
- **Búsqueda global**: consulta unificada en TMDB, Spotify, IGDB, Google Books, Met Museum y Cleveland Museum of Art.
- **Feed personalizado**: curación y reranking de contenido basado en el perfil artístico del usuario (OCEAN).
- **Chat con IA**: conversaciones persistentes, streaming de respuestas y herramientas de agente (Gemini).
- **Test OCEAN**: almacenamiento de resultados de personalidad y generación de descripciones artísticas.
- **Integraciones externas**: Spotify, IGDB, TMDB, Google Books, Pinata (IPFS) y enriquecimiento de descripciones con IA.

## Stack tecnológico

| Tecnología | Uso |
|---|---|
| Node.js + Express 5 | Servidor HTTP y API REST |
| MongoDB + Mongoose | Base de datos NoSQL |
| Google Gemini | Chat, embeddings y enriquecimiento de contenido |
| JWT + Passport | Autenticación y sesiones |
| Swagger (OpenAPI 3) | Documentación interactiva de la API |
| Jest + Supertest | Tests automatizados |

## Requisitos previos

- [Node.js](https://nodejs.org/) 18 o superior
- [MongoDB](https://www.mongodb.com/) (local o Atlas)
- Cuentas y API keys de los servicios externos que vayas a usar (ver variables de entorno)

<<<<<<< HEAD
## Instalación

```bash
# Clonar el repositorio
git clone <url-del-repositorio>
cd "Dream Lodge - BackEnd"

# Instalar dependencias
npm install
```

## Variables de entorno

Crea un archivo `.env` en la raíz del proyecto con las siguientes variables:

```env
# Servidor
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:8081

# Base de datos
DB_URI=mongodb://localhost:27017/dreamlodge

# Autenticación
JWT_SECRET=tu_jwt_secret_seguro

# Google OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
CALLBACK_URL=http://localhost:3000/api/users/google/callback

# Email (Nodemailer)
EMAIL_USER=
EMAIL_PASS=

# Google Gemini (IA)
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.0-flash
GEMINI_CHAT_MODEL=
GEMINI_EMBEDDING_MODEL=text-embedding-004

# Integraciones de catálogo
TMDB_API_KEY=
SPOTIFY_CLIENT_ID=
SPOTIFY_CLIENT_SECRET=
IGDB_CLIENT_ID=
IGDB_CLIENT_SECRET=
GOOGLE_BOOKS_API_KEY=
GOOGLE_BOOKS_LANG_RESTRICT=

# Almacenamiento IPFS (Pinata)
PINATA_KEY=
PINATA_SECRET=

# MCP interno (endpoints protegidos)
MCP_INTERNAL_SECRET=

# Feed y embeddings (opcionales)
FEED_TARGET_CANDIDATES=40
FEED_EMBED_CONCURRENCY=6
FEED_SKIP_EMBED_RERANK=false
CANDIDATE_MATCH_MIN_SCORE=0.55
```

> **Nota:** No todas las variables son obligatorias para arrancar el servidor. Sin `DB_URI` la app inicia pero no conecta a MongoDB. Sin claves de APIs externas, las funciones que dependen de ellas devolverán error o resultados vacíos.

## Ejecución

```bash
# Modo producción
npm start

# Backfill de embeddings de obras (script puntual)
npm run embeddings:backfill
```

El servidor escucha en `http://localhost:3000` por defecto.
=======

>>>>>>> 86a94d02bca02e1ff5841a0641f67a1300e70f46

### Endpoints de sistema

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/` | Estado de la API |
| `GET` | `/health` | Health check (usado en despliegue Koyeb) |
| `GET` | `/api-docs` | Documentación Swagger |
| `GET` | `/reset-password-redirect` | Página de redirección para deep link de la app móvil |

## Estructura del proyecto

```
Dream Lodge - BackEnd/
├── app.js                  # Punto de entrada, CORS, rutas y shutdown
├── config/
│   ├── mongo.js            # Conexión a MongoDB
│   └── contentLocaleConfig.js
├── controllers/            # Lógica de endpoints HTTP
├── docs/
│   └── swagger.js          # Configuración OpenAPI
├── middleware/
│   ├── session.js          # authUser (JWT)
│   ├── googleAuth.js       # Passport Google OAuth
│   └── mcpInternalAuth.js
├── models/nosql/           # Esquemas Mongoose
├── routes/                 # Rutas (auto-registradas en /api/<nombre>)
├── services/
│   ├── ai/                 # Chat, feed, embeddings, Gemini
│   ├── integrations/       # Clientes TMDB, Spotify, IGDB, etc.
│   ├── persistence/        # Persistencia de chat
│   └── search/             # Búsqueda global
├── scripts/                # Scripts de mantenimiento
├── test/                   # Tests con Jest
├── utils/                  # Helpers (JWT, validación, IPFS, email)
└── validators/             # Validaciones express-validator
```

Las rutas se registran automáticamente desde `routes/index.js`: cada archivo en `routes/` se monta bajo `/api/<nombre-del-archivo>`.

## API — Módulos principales

Todas las rutas de negocio están bajo el prefijo `/api`.

| Módulo | Base | Descripción |
|---|---|---|
| **Users** | `/api/users` | Registro, login, perfil, Google OAuth, reset de contraseña |
| **Artworks** | `/api/artworks` | Obras, listas del usuario, similares, traducción y enriquecimiento |
| **Feed** | `/api/feed` | Feed personalizado, estado y rebuild |
| **Chat** | `/api/chat` | Mensajes, streaming, conversaciones y recomendaciones |
| **Global Search** | `/api/globalSearch` | Búsqueda unificada multi-fuente |
| **Ocean** | `/api/ocean` | Test de personalidad OCEAN y perfil artístico |
| **Spotify** | `/api/spotify` | Token de acceso de la app |
| **IGDB** | `/api/IGDB` | Búsqueda de videojuegos |
| **Internal** | `/api/internal` | Endpoints internos protegidos (MCP) |

### Autenticación

Los endpoints protegidos requieren el header:

```
Authorization: Bearer <token_jwt>
```

El token se obtiene al registrarse o iniciar sesión en `/api/users/login` o `/api/users/register`.

<<<<<<< HEAD
### Documentación interactiva

Con el servidor en marcha, abre:

```
http://localhost:3000/api-docs
```

## Tests

```bash
npm test
```

Los tests están en `test/` y cubren controladores, servicios de IA y utilidades. Se ejecutan con Jest y Supertest.

## Despliegue

El proyecto incluye un endpoint `/health` compatible con plataformas como **Koyeb**. Configura las variables de entorno en el panel de tu proveedor y define `FRONTEND_URL` con la URL de producción del frontend para CORS.
=======
>>>>>>> 86a94d02bca02e1ff5841a0641f67a1300e70f46

## Licencia

Proyecto privado — Dream Lodge.
<<<<<<< HEAD
=======

>>>>>>> 86a94d02bca02e1ff5841a0641f67a1300e70f46
