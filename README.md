# feature-schematic

Un schematic de Angular CLI (`ng generate`) que crea una carpeta de feature "feature-first": un componente de página standalone, un service, un facade, modelos/DTOs/mappers, y un archivo de rutas — y además registra la nueva feature en el `app.routes.ts` de la aplicación destino.

## ¿Qué genera?

Al ejecutar el schematic con un nombre `<name>`, se crea la carpeta `<name>/` con:

| Archivo | Contenido |
|---|---|
| `<name>.ts` | Componente standalone, `export default`, selector `app-<name>` |
| `<name>.html` / `<name>.css` | Template y estilos del componente |
| `<name>-service.ts` | `@Injectable({ providedIn: 'root' })` con `resourceName` |
| `<name>-facade.ts` | `@Injectable()` que inyecta el service |
| `routes.ts` | `export default` de un array `Routes` con una entrada `loadComponent` hacia el componente de página |
| `models/<name>-models.ts` | Interfaz `<Name>FormValue` |
| `models/<name>-dtos.ts` | Interfaz `<Name>Dto` |
| `models/mappers.ts` | Función `to<Name>FormValue(dto)` (stub) |
| `components/` | Carpeta vacía para componentes locales de la feature |
| `resolvers/` | Carpeta vacía para resolvers locales de la feature |

Además, el schematic edita `src/app/app.routes.ts` de la app destino (usando `ts-morph` sobre el AST, no regex):

- Agrega un `import <name>Routes from './<ruta-relativa>/routes'`.
- Agrega `{ path: '<name-dasherizado>', loadChildren: () => <name>Routes }` al array `routes`.
- Es idempotente: si el import o la entrada de ruta ya existen, no los duplica.
- Si `src/app/app.routes.ts` no existe, no falla: emite un warning (en español) y continúa, dejando el registro manual a cargo del usuario.

## Instalación local (desarrollo del schematic)

Este repo es el propio paquete del schematic. Para trabajar en él:

```bash
npm install
npm run build   # compila TypeScript con tsc -p tsconfig.json
npm test        # build + vitest run
```

Notas de build:

- `npm run build` compila `src/**/*.ts` con `tsc`. Los `.js`/`.d.ts` quedan **junto a los `.ts`** en `src/feature/` (no hay carpeta `dist/` real, a pesar de que `package.json#main` apunte a `dist/index.js` — ese campo no se usa; el entry point real es `schematics: "./src/collection.json"`, que apunta a JS compilado dentro de `src/`).
- Los templates bajo `src/feature/files/**` están excluidos del build de TS (contienen interpolación `<%= %>` que no es TypeScript válido).
- `npm test` corre el build primero porque `SchematicTestRunner` carga el schematic a través de `collection.json`, que apunta al JS ya compilado — si no compilás antes, los tests corren contra código desactualizado.

Para correr un solo archivo de test:

```bash
npx vitest run src/feature/index_spec.ts
```

## Instalación en el proyecto Angular destino (target)

El paquete no está publicado en un registry en este momento, así que hay dos formas de usarlo desde una app Angular real:

### Opción A: enlace local (`npm link` o dependencia de archivo)

```bash
# 1. En este repo (feature-schematic), compilar:
npm install
npm run build

# 2. Desde la app Angular destino, instalar apuntando a esta carpeta:
npm install --save-dev "C:/code/Pitaya/fullstack/feature-schematic"
# (o con ruta relativa/absoluta que corresponda en tu máquina)
```

Esto agrega el paquete como `devDependency` en el `package.json` de la app destino, resolviendo `schematics` a `./src/collection.json` de este repo.

### Opción B: `npm pack` + instalación del tarball

```bash
# En este repo:
npm run build
npm pack   # genera feature-schematic-0.0.0.tgz

# En la app destino:
npm install --save-dev /ruta/a/feature-schematic-0.0.0.tgz
```

Útil cuando no querés depender de una ruta de filesystem fija (por ejemplo, para compartir el tarball con el equipo).

> **Importante:** los templates generados importan `@shared-services/base-service` y `@shared-services/base-crud-facade` desde el path que uses en tu app — asegurate de que la app destino tenga esos módulos (con path mapping en `tsconfig.json`) antes de generar features, si tus templates dependen de ellos. Verificá el contenido actual de los templates en `src/feature/files/` para confirmar qué imports esperan, ya que este contrato puede cambiar entre versiones del schematic.

## Uso: comandos y parámetros

Una vez instalado en la app destino, se ejecuta con `ng generate` (o `schematics` directamente):

```bash
ng generate feature-schematic:feature <name> [opciones]
# o abreviado, si "feature-schematic" es el único collection instalado:
ng generate feature:feature <name> [opciones]
```

### Parámetros (`schema.json`)

| Parámetro | Tipo | Requerido | Descripción | Default |
|---|---|---|---|---|
| `name` | `string` | Sí | Nombre de la feature. Acepta nombres anidados como `admin/users`. Se toma por posición (primer argumento) si no se pasa `--name`. | — |
| `project` | `string` | No | Proyecto Angular destino (tal como está definido en `angular.json`). | Proyecto default del workspace |
| `path` | `string` | No | Path destino, relativo al `sourceRoot` del proyecto. | `<sourceRoot>/app/features` |

### Ejemplos

Generar una feature simple `orders` en el proyecto default del workspace:

```bash
ng generate feature-schematic:feature orders
```

Esto crea `src/app/features/orders/` (asumiendo `sourceRoot: src`) con `orders.ts`, `orders-service.ts`, `orders-facade.ts`, `routes.ts`, `models/`, `components/`, `resolvers/`; y agrega la ruta `orders` a `src/app/app.routes.ts`.

Generar una feature anidada:

```bash
ng generate feature-schematic:feature admin/users
```

Crea `src/app/features/admin/users/users.ts` (el nombre de archivo usa solo el último segmento, `users`, dasherizado). La ruta registrada en `app.routes.ts` usa `strings.dasherize(name)` sobre el nombre completo recibido — revisá el resultado en `app.routes.ts` tras generar para confirmar el valor exacto en tu caso.

Especificar un proyecto en un workspace multi-proyecto:

```bash
ng generate feature-schematic:feature invoices --project=admin-app
```

Especificar un path destino distinto al default (`app/features`):

```bash
ng generate feature-schematic:feature invoices --path=src/app/modules
```

Modo dry-run (no escribe nada, solo muestra qué archivos crearía/modificaría — flag estándar de Angular CLI, no específico de este schematic):

```bash
ng generate feature-schematic:feature orders --dry-run
```

## Testing del schematic

Los tests (`src/feature/index_spec.ts`) usan `SchematicTestRunner` de `@angular-devkit/schematics/testing` contra el `collection.json` compilado, con un `Tree` en memoria que simula un `angular.json` y un `app.routes.ts` mínimos. No hay forma de correr el schematic contra una app Angular real desde este repo — la verificación de output nuevo (archivos generados, `app.routes.ts` reescrito) se hace agregando/actualizando assertions en ese spec, no de forma manual.

No hay script de lint separado en este paquete.
