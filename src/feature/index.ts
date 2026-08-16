import {
  apply,
  applyTemplates,
  chain,
  mergeWith,
  move,
  Rule,
  SchematicContext,
  SchematicsException,
  Tree,
  url,
} from '@angular-devkit/schematics';
import { strings } from '@angular-devkit/core';
import { Project, QuoteKind, SyntaxKind } from 'ts-morph';
import { buildDefaultPath, getWorkspace } from '@schematics/angular/utility/workspace';
import { parseName } from '@schematics/angular/utility/parse-name';
import { Options } from './schema';

const APP_ROUTES_PATH = 'src/app/app.routes.ts';

function addFeatureToAppRoutes(featureName: string, featureDirRelativeToApp: string): Rule {
  return (tree: Tree, context: SchematicContext) => {
    if (!tree.exists(APP_ROUTES_PATH)) {
      context.logger.warn(
        `No se encontró ${APP_ROUTES_PATH}; se omite el registro automático de la ruta. Registrala manualmente.`,
      );
      return tree;
    }

    const buffer = tree.read(APP_ROUTES_PATH);
    if (!buffer) {
      throw new SchematicsException(`No se pudo leer ${APP_ROUTES_PATH}`);
    }

    const content = buffer.toString('utf-8');
    const project = new Project({
      useInMemoryFileSystem: true,
      manipulationSettings: { quoteKind: QuoteKind.Single },
    });
    const sourceFile = project.createSourceFile(APP_ROUTES_PATH, content);

    const routePath = strings.dasherize(featureName);

    const importIdentifier = `${strings.camelize(featureName)}Routes`;
    const importPath = `./${featureDirRelativeToApp}/routes`;
    const routeEntry = `
      { 
        path: '${routePath}', 
        loadChildren: () => ${importIdentifier} 
      }`;

    const alreadyImported = sourceFile
      .getImportDeclarations()
      .some((imp) => imp.getModuleSpecifierValue() === importPath);

    if (!alreadyImported) {
      sourceFile.addImportDeclaration({
        defaultImport: importIdentifier,
        moduleSpecifier: importPath,
      });
    }

    const routesArray = sourceFile
      .getVariableDeclarations()
      .find((decl) => decl.getName() === 'routes')
      ?.getInitializerIfKind(SyntaxKind.ArrayLiteralExpression);

    if (!routesArray) {
      throw new SchematicsException(`No se encontró el array 'routes' en ${APP_ROUTES_PATH}`);
    }

    const alreadyRegistered = routesArray
      .getElements()
      .some((el) => el.getText().includes(`path: '${routePath}'`));

    if (!alreadyRegistered) {
      routesArray.addElement(routeEntry);
    }

    tree.overwrite(APP_ROUTES_PATH, sourceFile.getFullText());
    return tree;
  };
}

export function feature(options: Options): Rule {
  return async (tree: Tree, _context: SchematicContext) => {
    const workspace = await getWorkspace(tree);
    const projectName = options.project ?? (workspace.extensions.defaultProject as string | undefined);

    if (!projectName) {
      throw new SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
    }

    const project = workspace.projects.get(projectName);
    if (!project) {
      throw new SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
    }

    const defaultBasePath = `${buildDefaultPath(project)}/features`;
    const parsedName = parseName(options.path ?? defaultBasePath, options.name);
    // The feature lives in its own folder, named after itself (e.g. features/admin/users/users.ts).
    const featureDestPath = `${parsedName.path}/${strings.dasherize(parsedName.name)}`;

    const templateSource = apply(url('./files'), [
      applyTemplates({
        ...strings,
        ...options,
        name: parsedName.name,
      }),
      move(featureDestPath),
    ]);

    // Path of the generated feature folder relative to src/app, for the app.routes.ts import.
    const featureDirRelativeToApp = featureDestPath.replace(/^\/?src\/app\//, '');

    return chain([
      mergeWith(templateSource),
      addFeatureToAppRoutes(parsedName.name, featureDirRelativeToApp),
    ]);
  };
}
