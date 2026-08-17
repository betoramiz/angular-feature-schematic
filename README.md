# feature-schematic

Un paquete de schematics de Angular CLI (`ng generate`) con tres schematics:

- **`feature`** — crea una carpeta de feature "feature-first": un componente de página standalone, un service, un facade, modelos/DTOs/mappers, y un archivo de rutas — y además registra la nueva feature en el `app.routes.ts` de la aplicación destino.
- **`form`** — genera un componente de formulario reactivo tipado (`NonNullableFormBuilder`) a partir de una interfaz TS ya existente, y lo coloca dentro de `components/` de una feature ya creada. Genera **HTML nativo por defecto**; con `--material` genera Angular Material en su lugar.
- **`jsonenv`** — scaffoldea configuración de environment vía JSON en runtime: dos archivos JSON en `public/assets/`, un `EnvironmentService` validado con Zod, y el registro automático de `provideAppInitializer(...)` en `app.config.ts` de la app destino.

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

## ¿Qué genera el schematic `form`?

A partir de una interfaz TS ya existente (por ejemplo la `<Name>FormValue` que genera `feature` en `models/<name>-models.ts`), crea un componente de formulario reactivo dentro de `<into>/components/<name>-form/`:

| Archivo | Contenido |
|---|---|
| `<name>-form.ts` | Clase `<Name>FormComponent` (**no** default export), selector `<name>-form`, `NonNullableFormBuilder`, outputs `submitted`/`cancelled`, reset completo con `ngForm` |
| `<name>-form.html` | `<form>` con un control HTML nativo (o Material si se pasa `--material`) por propiedad de la interfaz |
| `<name>-form.css` | Vacío |

**Por defecto (sin `--material`) el schematic genera HTML nativo, sin ninguna dependencia de Angular Material.** Con `--material` genera Angular Material (`mat-form-field`, `mat-checkbox`, `mat-datepicker`, `matButton`) — el comportamiento que tenía este schematic originalmente. Internamente son dos conjuntos de templates completamente separados (`src/form/files/plain/` y `src/form/files/material/`), no un único template con condicionales.

El mapeo de campos se hace leyendo la interfaz con `ts-morph` (no en tiempo de ejecución del navegador, sino al generar):

| Tipo TS de la propiedad | Control nativo (default) | Control con `--material` |
|---|---|---|
| `string` | `<input>` | `mat-form-field` + `input matInput` |
| `number` | `<input type="number">` | `mat-form-field` + `input matInput type="number"` |
| `boolean` | `<input type="checkbox">` | `mat-checkbox` |
| `Date` | `<input type="date">` — el control se tipa **`string`** (ISO `YYYY-MM-DD`), no `Date \| null`, para no depender de ningún date-adapter | `mat-form-field` + `input matDatepicker` (con `mat-datepicker`/`mat-datepicker-toggle`), control tipado `Date \| null` |
| Cualquier otro tipo (array, objeto, unión, referencia a otro tipo) | Se genera igual como control de texto, pero marcado con un comentario `// TODO` en `.ts` y `<!-- TODO -->` en `.html` para completar a mano — el schematic **nunca falla** por un tipo no soportado (en ambas variantes) | (ídem) |

`Validators.required` se agrega si la propiedad **no** tiene `?` en la interfaz TS; se omite si es opcional (en ambas variantes). Con `--material`, los imports de Material (`MatCheckboxModule`, módulos de datepicker) se agregan solo si hay al menos un campo de ese tipo.

Con `--material`, si hay un campo `Date`, el schematic imprime un aviso: `provideNativeDateAdapter()` y `MAT_DATE_LOCALE` deben ir en los `providers` del **componente de página** que use el form, no en el form component mismo. Sin `--material` este aviso no aplica (el `<input type="date">` nativo no necesita adapter).

Este schematic **no** toca `app.routes.ts` — los formularios no son ruteables.

## ¿Qué genera el schematic `jsonenv`?

`ng generate feature-schematic:jsonenv [--project=<proyecto>]`. El único parámetro es `project` (opcional): igual que en `feature`, si no se pasa `--project` la Angular CLI lo infiere sola (proyecto del directorio actual, o el único proyecto del workspace si no es ambiguo) — el schematic **no** busca ninguna propiedad `defaultProject` en `angular.json`. Si no se puede inferir un proyecto, falla pidiendo `--project` explícito. Genera:

| Archivo | Contenido |
|---|---|
| `public/assets/environment.json` | Valores dev por defecto, ej. `{ "apiUrl": "http://localhost:5255/api" }` |
| `public/assets/environment.template.json` | Mismo shape con placeholders `${VAR}` (ej. `${API_URL}`) para sustitución en deploy |
| `<sourceRoot>/app/shared/models/environment-config.ts` | `environmentConfigSchema` (Zod) + tipo inferido `EnvironmentConfigType` |
| `<sourceRoot>/app/shared/services/environment.service.ts` | `EnvironmentService`: hace `fetch('/assets/environment.json')`, valida con `safeParse`, expone el resultado vía `signal` (`config$` lanza si se lee antes de que resuelva `loadConfig()`) |

Además, el schematic edita dos archivos existentes de la app destino (usando `ts-morph` sobre el AST para `app.config.ts`, no regex):

- **`src/app/app.config.ts`**: agrega `inject`/`provideAppInitializer` al import existente de `@angular/core` (sin duplicar la declaración de import), agrega el import de `EnvironmentService`, y agrega `provideAppInitializer(() => inject(EnvironmentService).loadConfig())` al array `providers`. Es idempotente: si la entrada ya existe, no la duplica. Si `app.config.ts` no existe, no falla: emite un warning (en español) y continúa.
- **`package.json`**: agrega `"zod"` a `dependencies` si no está presente. Recordá correr `npm install` después de generar.

> **Importante:** al igual que `feature` con `@shared-services/base-service`, este schematic asume que la app destino ya tiene los alias `@shared-services/*` y `@shared-model/*` configurados en su `tsconfig.json` — no hay nada acá que verifique ese contrato en build time.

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

### Opción C: `npm link`

```bash
# En este repo:
npm run build
npm link

# En la app destino:
npm link feature-schematic
```

A diferencia de la Opción A, `npm link` crea un symlink real (no una copia de `package.json`/instalación), así que los cambios que hagas en este repo (tras volver a correr `npm run build`) se reflejan de inmediato en la app destino sin reinstalar nada. Es la forma más rápida de iterar mientras desarrollás el schematic, pero puede fallar en setups con `node_modules` estrictos o hoisting raro (algunos gestores de paquetes o versiones de Angular CLI no resuelven bien los symlinks del resolver de `schematics`); si `ng generate` no encuentra la colección tras el link, usá la Opción A o B.

Para deshacer: `npm unlink feature-schematic` en la app destino, y opcionalmente `npm unlink -g feature-schematic` en este repo.

> **Importante:** los templates generados importan `@shared-services/base-service` y `@shared-services/base-crud-facade` desde el path que uses en tu app — asegurate de que la app destino tenga esos módulos (con path mapping en `tsconfig.json`) antes de generar features, si tus templates dependen de ellos. Verificá el contenido actual de los templates en `src/feature/files/` para confirmar qué imports esperan, ya que este contrato puede cambiar entre versiones del schematic.

## Uso: comandos y parámetros

Una vez instalado en la app destino, se ejecutan con `ng generate` (o `schematics` directamente):

```bash
ng generate feature-schematic:feature <name> [opciones]
ng generate feature-schematic:form <name> --schema=<path> --into=<path> [opciones]
ng generate feature-schematic:jsonenv [--project=<name>]
```

> **Importante — casing de los flags en la CLI:** Angular CLI (`yargs`) espera los flags **en kebab-case** en la línea de comandos y los convierte a camelCase internamente para matchear contra `schema.json`. Para parámetros de una sola palabra (`name`, `schema`, `into`, `project`) esto es invisible. Pero para `interfaceName` (dos palabras) hay que pasarlo como `--interface-name`; usar `--interfaceName` (camelCase) directamente falla con `Error: Unknown argument: interfaceName`, aunque la property exista en `schema.json`.

### Parámetros de `feature` (`src/feature/schema.json`)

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

### Parámetros de `form` (`src/form/schema.json`)

| Parámetro | Tipo | Requerido | Descripción | Default |
|---|---|---|---|---|
| `name` | `string` | Sí | Nombre del formulario. Genera `<name>-form.ts`, clase `<Name>FormComponent`, selector `<name>-form`. Se toma por posición (primer argumento) si no se pasa `--name`. | — |
| `schema` | `string` | Sí | Path (relativo a la raíz del workspace/Tree) al archivo `.ts` que define la interfaz fuente, ej. `src/app/features/users/models/users-models.ts`. | — |
| `into` | `string` | Sí | Path a la **raíz de una feature ya existente**, relativo al `sourceRoot` del proyecto (ej. `app/features/users`), sin `/components` al final — el schematic lo agrega automáticamente. Debe ser una carpeta con contenido (falla si `into` no existe). | — |
| `project` | `string` | No | Proyecto Angular destino. | Proyecto default del workspace |
| `interfaceName` | `string` | No | Nombre de la interfaz a usar si el archivo de `schema` tiene varias declaradas. En la CLI se pasa como `--interface-name`. | `<Classify(name)>FormValue`, o la primera interfaz del archivo si esa no existe |
| `material` | `boolean` | No | Si es `true`, genera el formulario con Angular Material (`mat-form-field`, `mat-checkbox`, `mat-datepicker`, `matButton`). Si es `false` (default), genera HTML nativo sin dependencias de Material — el campo `Date` se tipa como `string` (`YYYY-MM-DD`) en vez de `Date \| null`. Se activa con el flag booleano bare `--material` (sin valor). | `false` |

### Ejemplos (`form`)

Generar un form `user` dentro de la feature `users` ya creada, usando el `<Name>FormValue` por convención — HTML nativo, sin Angular Material (default):

```bash
ng generate feature-schematic:form user \
  --schema=src/app/features/users/models/users-models.ts \
  --into=app/features/users
```

Esto crea `src/app/features/users/components/user-form/user-form.ts` (y `.html`/`.css`).

El mismo form, pero generado con Angular Material:

```bash
ng generate feature-schematic:form user \
  --schema=src/app/features/users/models/users-models.ts \
  --into=app/features/users \
  --material
```

Especificar explícitamente qué interfaz usar cuando el archivo de `schema` tiene varias (nota el `--interface-name` en kebab-case):

```bash
ng generate feature-schematic:form createEdit \
  --schema=src/app/features/luchadores/models/luchadores-models.ts \
  --into=app/features/luchadores \
  --interface-name=LuchadoresFormValue
```

### Parámetros de `jsonenv` (`src/jsonenv/schema.json`)

| Parámetro | Tipo | Requerido | Descripción | Default |
|---|---|---|---|---|
| `project` | `string` | No | Proyecto Angular destino (tal como está definido en `angular.json`). | Inferido por Angular CLI igual que en los schematics built-in (`$source: projectName`) — **no** se lee ninguna propiedad `defaultProject` de `angular.json`. Si no se puede inferir, falla pidiendo `--project`. |

### Ejemplos (`jsonenv`)

En un workspace de un solo proyecto (o parado en el directorio del proyecto), sin necesidad de `--project`:

```bash
ng generate feature-schematic:jsonenv
```

En un workspace multi-proyecto, especificando el proyecto explícitamente:

```bash
ng generate feature-schematic:jsonenv --project=admin-app
```

## Testing del schematic

Los tests (`src/feature/index_spec.ts`, `src/form/index_spec.ts` y `src/jsonenv/index_spec.ts`) usan `SchematicTestRunner` de `@angular-devkit/schematics/testing` contra el `collection.json` compilado, con un `Tree` en memoria que simula un `angular.json` y los archivos fuente mínimos que necesita cada schematic (`app.routes.ts` para `feature`; un archivo de modelos con una interfaz y una carpeta de feature "existente" para `form`; `app.config.ts` y `package.json` para `jsonenv`, incluyendo un caso sin `--project` y otro de idempotencia corriendo el schematic dos veces). La verificación de output nuevo (archivos generados, contenido, `app.routes.ts`/`app.config.ts` reescritos) se hace agregando/actualizando assertions en esos specs.

Para probar contra una app Angular real (por ejemplo para reproducir un problema de parseo de argumentos de la CLI, que `SchematicTestRunner` no ejercita porque invoca el schematic en memoria sin pasar por el parser de `ng generate`), hay que levantar un workspace aparte y usar `npm link` — ver [Instalación en el proyecto Angular destino](#instalación-en-el-proyecto-angular-destino-target).

No hay script de lint separado en este paquete.
