import { describe, it, expect } from 'vitest';
import { SchematicTestRunner } from '@angular-devkit/schematics/testing';
import { Tree } from '@angular-devkit/schematics';
import * as path from 'path';

const collectionPath = path.join(__dirname, '../collection.json');

const ANGULAR_JSON = JSON.stringify({
  version: 1,
  projects: {
    'demo-app': {
      projectType: 'application',
      root: '',
      sourceRoot: 'src',
      prefix: 'app',
      architect: {},
    },
  },
});

const APP_CONFIG = `import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
  ]
};
`;

const PACKAGE_JSON = JSON.stringify({
  name: 'demo-app',
  version: '0.0.0',
  dependencies: {
    '@angular/core': '^22.0.0',
  },
});

function baseTree(): Tree {
  const tree = Tree.empty();
  tree.create('angular.json', ANGULAR_JSON);
  tree.create('src/app/app.config.ts', APP_CONFIG);
  tree.create('package.json', PACKAGE_JSON);
  return tree;
}

function runner(): SchematicTestRunner {
  return new SchematicTestRunner('schematics', collectionPath);
}

describe('jsonenv schematic', () => {
  it('genera el par de JSON de environment en public/assets', async () => {
    const tree = await runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());

    expect(tree.exists('public/assets/environment.json')).toBe(true);
    expect(tree.exists('public/assets/environment.template.json')).toBe(true);

    expect(JSON.parse(tree.readContent('public/assets/environment.json'))).toEqual({
      apiUrl: 'http://localhost:5255/api',
    });
    expect(JSON.parse(tree.readContent('public/assets/environment.template.json'))).toEqual({
      apiUrl: '${API_URL}',
    });
  });

  it('genera el modelo zod y el EnvironmentService', async () => {
    const tree = await runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());

    expect(tree.exists('src/app/shared/models/environment-config.ts')).toBe(true);
    expect(tree.exists('src/app/shared/services/environment.service.ts')).toBe(true);

    const model = tree.readContent('src/app/shared/models/environment-config.ts');
    expect(model).toContain('environmentConfigSchema');
    expect(model).toContain("from 'zod'");

    const service = tree.readContent('src/app/shared/services/environment.service.ts');
    expect(service).toContain('export class EnvironmentService');
    expect(service).toContain('@shared-model/environment-config');
    expect(service).toContain('loadConfig');
  });

  it('registra EnvironmentService en app.config.ts', async () => {
    const tree = await runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());

    const appConfig = tree.readContent('src/app/app.config.ts');
    expect(appConfig).toMatch(/import \{[^}]*inject[^}]*\} from '@angular\/core';/);
    expect(appConfig).toMatch(/import \{[^}]*provideAppInitializer[^}]*\} from '@angular\/core';/);
    expect(appConfig).toContain("import { EnvironmentService } from '@shared-services/environment.service';");
    expect(appConfig).toMatch(/provideAppInitializer\(\(\) => inject\(EnvironmentService\)\.loadConfig\(\)\)/);

    // los providers previos siguen presentes
    expect(appConfig).toContain('provideBrowserGlobalErrorListeners()');
    expect(appConfig).toContain('provideRouter(routes)');

    // no se duplica el import de '@angular/core'
    const coreImportMatches = appConfig.match(/from '@angular\/core';/g) ?? [];
    expect(coreImportMatches.length).toBe(1);
  });

  it('es idempotente al correr dos veces', async () => {
    const firstRun = await runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
    const secondRun = await runner().runSchematic('jsonenv', { project: 'demo-app' }, firstRun);

    const appConfig = secondRun.readContent('src/app/app.config.ts');

    const providerMatches = appConfig.match(/inject\(EnvironmentService\)\.loadConfig\(\)/g) ?? [];
    expect(providerMatches.length).toBe(1);

    const coreImportMatches = appConfig.match(/from '@angular\/core';/g) ?? [];
    expect(coreImportMatches.length).toBe(1);

    const pkg = JSON.parse(secondRun.readContent('package.json'));
    expect(pkg.dependencies.zod).toBeDefined();
  });

  it('agrega zod a package.json sin tocar dependencias existentes', async () => {
    const tree = await runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());

    const pkg = JSON.parse(tree.readContent('package.json'));
    expect(pkg.dependencies.zod).toBeDefined();
    expect(pkg.dependencies['@angular/core']).toBe('^22.0.0');
  });

  it('no lanza si falta app.config.ts, pero igual genera el resto', async () => {
    const tree = baseTree();
    tree.delete('src/app/app.config.ts');

    const result = await runner().runSchematic('jsonenv', { project: 'demo-app' }, tree);

    expect(result.exists('public/assets/environment.json')).toBe(true);
    expect(result.exists('src/app/shared/services/environment.service.ts')).toBe(true);
  });

  it('lanza si no se pasa --project y no se puede inferir', async () => {
    const tree = baseTree();

    await expect(runner().runSchematic('jsonenv', {}, tree)).rejects.toThrow();
  });
});
