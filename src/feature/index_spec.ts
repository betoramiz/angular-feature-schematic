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

const APP_ROUTES = `import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
`;

function baseTree(): Tree {
  const tree = Tree.empty();
  tree.create('angular.json', ANGULAR_JSON);
  tree.create('src/app/app.routes.ts', APP_ROUTES);
  return tree;
}

function runner(): SchematicTestRunner {
  return new SchematicTestRunner('schematics', collectionPath);
}

describe('feature schematic', () => {
  it('genera todos los archivos con solo pasar --name', async () => {
    const tree = await runner().runSchematic(
      'feature',
      { name: 'orders', project: 'demo-app' },
      baseTree(),
    );

    expect(tree.exists('src/app/features/orders/orders.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/orders.html')).toBe(true);
    expect(tree.exists('src/app/features/orders/orders.css')).toBe(true);
    expect(tree.exists('src/app/features/orders/orders-service.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/orders-facade.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/routes.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/models/orders-models.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/models/orders-dtos.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/models/mappers.ts')).toBe(true);
    expect(tree.exists('src/app/features/orders/resolvers/get-all-orders.resolver.ts')).toBe(false);
    expect(tree.exists('src/app/features/orders/resolvers/.gitkeep')).toBe(true);
    expect(tree.exists('src/app/features/orders/components/.gitkeep')).toBe(true);

    const page = tree.readContent('src/app/features/orders/orders.ts');
    expect(page).toContain('export default class Orders');

    const routesFile = tree.readContent('src/app/features/orders/routes.ts');
    expect(routesFile).toContain('export default routes');
  });

  it('registra la feature en app.routes.ts con loadChildren', async () => {
    const tree = await runner().runSchematic(
      'feature',
      { name: 'orders', project: 'demo-app' },
      baseTree(),
    );

    const appRoutes = tree.readContent('src/app/app.routes.ts');
    expect(appRoutes).toContain("import ordersRoutes from './features/orders/routes';");
    expect(appRoutes).toMatch(/path:\s*'orders',\s*loadChildren:\s*\(\)\s*=>\s*ordersRoutes/);
  });

  it('soporta subcarpetas anidadas (admin/users)', async () => {
    const tree = await runner().runSchematic(
      'feature',
      { name: 'admin/users', project: 'demo-app' },
      baseTree(),
    );

    expect(tree.exists('src/app/features/admin/users/users.ts')).toBe(true);
    expect(tree.exists('src/app/features/admin/users/users-service.ts')).toBe(true);
    expect(tree.exists('src/app/features/admin/users/routes.ts')).toBe(true);

    const appRoutes = tree.readContent('src/app/app.routes.ts');
    expect(appRoutes).toContain("import usersRoutes from './features/admin/users/routes';");
  });
});
