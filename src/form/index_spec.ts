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

const USERS_MODELS = `export interface UserFormValue {
  name: string;
  age?: number;
  active: boolean;
  birthDate: Date;
  tags: string[];
}
`;

const SIMPLE_MODELS = `export interface UserFormValue {
  name: string;
  age: number;
}
`;

function baseTree(modelsContent = USERS_MODELS): Tree {
  const tree = Tree.empty();
  tree.create('angular.json', ANGULAR_JSON);
  tree.create('src/app/features/users/models/users-models.ts', modelsContent);
  tree.create('src/app/features/users/components/.gitkeep', '');
  return tree;
}

function runner(): SchematicTestRunner {
  return new SchematicTestRunner('schematics', collectionPath);
}

const DEFAULT_OPTIONS = {
  name: 'user',
  schema: 'src/app/features/users/models/users-models.ts',
  into: 'app/features/users',
  project: 'demo-app',
};

const MATERIAL_OPTIONS = { ...DEFAULT_OPTIONS, material: true };

describe('form schematic (Angular Material, --material)', () => {
  it('genera el componente en components/<name>-form con todos los archivos', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());

    expect(tree.exists('src/app/features/users/components/user-form/user-form.ts')).toBe(true);
    expect(tree.exists('src/app/features/users/components/user-form/user-form.html')).toBe(true);
    expect(tree.exists('src/app/features/users/components/user-form/user-form.css')).toBe(true);
  });

  it('la clase no es un default export y usa el selector correcto', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    expect(ts).toContain("selector: 'user-form'");
    expect(ts).toContain('export class UserFormComponent');
    expect(ts).not.toContain('export default');
  });

  it('importa la interfaz del schema con la ruta relativa correcta', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    expect(ts).toContain("import { UserFormValue } from '../../models/users-models';");
  });

  it('marca required en campos sin ? y omite Validators.required en campos opcionales', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    expect(ts).toContain("name: ['', Validators.required]");
    expect(ts).toMatch(/age: \[0\]/);
    expect(ts).not.toMatch(/age: \[0, Validators\.required\]/);
  });

  it('genera checkbox para boolean y datepicker para Date, con imports condicionales', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');

    expect(ts).toContain("import { MatCheckboxModule } from '@angular/material/checkbox';");
    expect(ts).toContain('MatDatepicker');
    expect(ts).toContain("import { MatSuffix } from '@angular/material/form-field';");
    expect(html).toContain('<mat-checkbox formControlName="active">');
    expect(html).toContain('matDatepicker');
  });

  it('no importa modulos de checkbox/datepicker si no hay campos boolean/Date', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree(SIMPLE_MODELS));
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    expect(ts).not.toContain('MatCheckboxModule');
    expect(ts).not.toContain('MatDatepicker');
  });

  it('marca con TODO los tipos no soportados (array) y los trata como texto', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(ts).toContain('// TODO');
    expect(ts).toMatch(/tags: \['', Validators\.required\]/);
    expect(html).toContain('<!-- TODO');
  });

  it('respeta las prohibiciones del skill de formularios', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(html).not.toContain('appearance=');
    expect(html).not.toContain('mat-flat-button');
    expect(html).not.toContain('mat-raised-button');
    expect(html).not.toContain('color="primary"');
  });

  it('incluye el patron de reset completo con ngForm', async () => {
    const tree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(ts).toContain("viewChild.required<FormGroupDirective>('ngForm')");
    expect(html).toContain('#ngForm="ngForm"');
  });

  it('respeta interfaceName cuando se especifica', async () => {
    const models = `export interface Other {
  x: string;
}
export interface UserFormValue {
  name: string;
}
`;
    const tree = await runner().runSchematic(
      'form',
      { ...MATERIAL_OPTIONS, interfaceName: 'Other' },
      baseTree(models),
    );
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    expect(ts).toContain('Other');
    expect(ts).toContain('x:');
  });
});

describe('form schematic (default: HTML nativo, sin --material)', () => {
  it('sin --material no aparece nada de Angular Material en .ts ni .html', async () => {
    const tree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');

    expect(ts).not.toMatch(/@angular\/material/);
    expect(ts).toContain('imports: [');
    expect(ts).toContain('ReactiveFormsModule');
    expect(html).not.toContain('mat-form-field');
    expect(html).not.toContain('mat-checkbox');
    expect(html).not.toContain('mat-datepicker');
    expect(html).not.toContain('mat-error');
    expect(html).not.toContain('matInput');
    expect(html).not.toContain('matButton');
  });

  it('material: false explícito da el mismo resultado que el default', async () => {
    const tree = await runner().runSchematic('form', { ...DEFAULT_OPTIONS, material: false }, baseTree());
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(html).not.toContain('mat-form-field');
  });

  it('campo Date se genera como input[type=date] con control tipado string (no Date|null)', async () => {
    const tree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');

    expect(html).toContain('type="date"');
    expect(html).toContain('formControlName="birthDate"');
    expect(ts).toMatch(/birthDate: \['', Validators\.required\]/);
    expect(ts).not.toContain('Date | null');
    expect(ts).not.toContain('MatDatepicker');
  });

  it('botones nativos sin matButton en la variante plain', async () => {
    const tree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(html).toContain('<button type="button" (click)="cancel()">Cancelar</button>');
    expect(html).toMatch(/<button type="submit" \[disabled\]="formGroup\.invalid">Guardar<\/button>/);
    expect(html).not.toContain('matButton');
  });

  it('checkbox nativo para boolean en la variante plain', async () => {
    const tree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('formControlName="active"');
    expect(html).not.toContain('mat-checkbox');
  });

  it('muestra error de validacion con un elemento nativo, no mat-error', async () => {
    const tree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
    expect(html).toContain('Este campo es obligatorio');
    expect(html).not.toContain('<mat-error>');
  });

  it('genera los mismos nombres de archivo y clase que la variante Material', async () => {
    const materialTree = await runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
    const plainTree = await runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
    for (const ext of ['ts', 'html', 'css']) {
      expect(materialTree.exists(`src/app/features/users/components/user-form/user-form.${ext}`)).toBe(true);
      expect(plainTree.exists(`src/app/features/users/components/user-form/user-form.${ext}`)).toBe(true);
    }
  });
});

describe('form schematic (validación de argumentos, independiente de --material)', () => {
  it('falla si el archivo de schema no existe', async () => {
    await expect(
      runner().runSchematic(
        'form',
        { ...DEFAULT_OPTIONS, schema: 'src/app/features/users/models/does-not-exist.ts' },
        baseTree(),
      ),
    ).rejects.toThrow();
  });

  it('falla si la interfaz no se encuentra', async () => {
    const models = `export interface SomethingElse { x: string; }`;
    await expect(
      runner().runSchematic('form', { ...DEFAULT_OPTIONS, interfaceName: 'DoesNotExist' }, baseTree(models)),
    ).rejects.toThrow();
  });

  it('falla si la feature indicada en --into no existe', async () => {
    const tree = Tree.empty();
    tree.create('angular.json', ANGULAR_JSON);
    tree.create('src/app/features/users/models/users-models.ts', USERS_MODELS);

    await expect(
      runner().runSchematic('form', { ...DEFAULT_OPTIONS, into: 'app/features/ghost' }, tree),
    ).rejects.toThrow();
  });
});
