import {
  apply,
  chain,
  mergeWith,
  move,
  Rule,
  SchematicContext,
  SchematicsException,
  Tree,
  url,
} from '@angular-devkit/schematics';
import { join, normalize } from '@angular-devkit/core';
import { Node, Project, QuoteKind, SourceFile, SyntaxKind } from 'ts-morph';
import { getWorkspace } from '@schematics/angular/utility/workspace';
import { Options } from './schema';

const ZOD_VERSION = '^4.4.3';

function ensureNamedImports(sourceFile: SourceFile, moduleSpecifier: string, names: string[]): void {
  const existing = sourceFile.getImportDeclaration(
    (decl) => decl.getModuleSpecifierValue() === moduleSpecifier,
  );

  if (existing) {
    const currentNames = new Set(existing.getNamedImports().map((ni) => ni.getName()));
    for (const name of names) {
      if (!currentNames.has(name)) {
        existing.addNamedImport(name);
      }
    }
    return;
  }

  sourceFile.addImportDeclaration({ moduleSpecifier, namedImports: names });
}

function findProvidersArray(sourceFile: SourceFile) {
  const candidates = sourceFile.getVariableDeclarations().filter((decl) => {
    const typeNode = decl.getTypeNode();
    const isTypedApplicationConfig = typeNode?.getText() === 'ApplicationConfig';
    const isNamedAppConfig = decl.getName() === 'appConfig';
    return isTypedApplicationConfig || isNamedAppConfig;
  });

  for (const decl of candidates) {
    const objLiteral = decl.getInitializerIfKind(SyntaxKind.ObjectLiteralExpression);
    if (!objLiteral) {
      continue;
    }
    const providersProp = objLiteral.getProperty('providers');
    if (!providersProp || !Node.isPropertyAssignment(providersProp)) {
      continue;
    }
    const arr = providersProp.getInitializerIfKind(SyntaxKind.ArrayLiteralExpression);
    if (arr) {
      return arr;
    }
  }

  return undefined;
}

function wireAppConfig(appConfigPath: string): Rule {
  return (tree: Tree, context: SchematicContext) => {
    if (!tree.exists(appConfigPath)) {
      context.logger.warn(
        `No se encontró ${appConfigPath}; se omite el registro automático de EnvironmentService. Regístralo manualmente.`,
      );
      return tree;
    }

    const buffer = tree.read(appConfigPath);
    if (!buffer) {
      throw new SchematicsException(`No se pudo leer ${appConfigPath}`);
    }

    const content = buffer.toString('utf-8');
    const project = new Project({
      useInMemoryFileSystem: true,
      manipulationSettings: { quoteKind: QuoteKind.Single },
    });
    const sourceFile = project.createSourceFile(appConfigPath, content);

    ensureNamedImports(sourceFile, '@angular/core', ['inject', 'provideAppInitializer']);
    ensureNamedImports(sourceFile, '@shared-services/environment.service', ['EnvironmentService']);

    const providersArray = findProvidersArray(sourceFile);
    if (!providersArray) {
      throw new SchematicsException(
        `No se encontró un objeto de configuración con una propiedad 'providers' (array) en ${appConfigPath}.`,
      );
    }

    const alreadyRegistered = providersArray
      .getElements()
      .some((el) => el.getText().replace(/\s+/g, ' ').includes('inject(EnvironmentService).loadConfig()'));

    if (!alreadyRegistered) {
      providersArray.addElement('provideAppInitializer(() => inject(EnvironmentService).loadConfig())');
    }

    tree.overwrite(appConfigPath, sourceFile.getFullText());
    return tree;
  };
}

function addZodDependency(): Rule {
  return (tree: Tree, context: SchematicContext) => {
    const pkgPath = 'package.json';
    if (!tree.exists(pkgPath)) {
      context.logger.warn(
        `No se encontró ${pkgPath} en la raíz del workspace; agrega "zod" como dependencia manualmente (npm install zod).`,
      );
      return tree;
    }

    const buffer = tree.read(pkgPath);
    if (!buffer) {
      throw new SchematicsException(`No se pudo leer ${pkgPath}`);
    }

    const pkg = JSON.parse(buffer.toString('utf-8'));
    pkg.dependencies ??= {};

    if (pkg.dependencies['zod']) {
      return tree;
    }

    pkg.dependencies['zod'] = ZOD_VERSION;
    tree.overwrite(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
    context.logger.info('Se agregó "zod" a package.json. Ejecuta npm install para instalarlo.');
    return tree;
  };
}

export function jsonenv(options: Options): Rule {
  return async (tree: Tree, _context: SchematicContext) => {
    const workspace = await getWorkspace(tree);
    const projectName = options.project;

    if (!projectName) {
      throw new SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
    }

    const project = workspace.projects.get(projectName);
    if (!project) {
      throw new SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
    }

    const projectRoot = project.root ?? '';
    const sourceRoot = project.sourceRoot ?? join(normalize(projectRoot), 'src');

    const assetsDest = join(normalize(projectRoot), 'public/assets');
    const appConfigPath = join(normalize(sourceRoot), 'app/app.config.ts');

    const assetsTemplate = apply(url('./files/assets'), [move(assetsDest)]);
    const appTemplate = apply(url('./files/app'), [move(join(normalize(sourceRoot), 'app'))]);

    return chain([
      mergeWith(assetsTemplate),
      mergeWith(appTemplate),
      wireAppConfig(appConfigPath),
      addZodDependency(),
    ]);
  };
}
