"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
const vitest_1 = require("vitest");
const testing_1 = require("@angular-devkit/schematics/testing");
const schematics_1 = require("@angular-devkit/schematics");
const path = __importStar(require("path"));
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
function baseTree(modelsContent = USERS_MODELS) {
    const tree = schematics_1.Tree.empty();
    tree.create('angular.json', ANGULAR_JSON);
    tree.create('src/app/features/users/models/users-models.ts', modelsContent);
    tree.create('src/app/features/users/components/.gitkeep', '');
    return tree;
}
function runner() {
    return new testing_1.SchematicTestRunner('schematics', collectionPath);
}
const DEFAULT_OPTIONS = {
    name: 'user',
    schema: 'src/app/features/users/models/users-models.ts',
    into: 'app/features/users',
    project: 'demo-app',
};
const MATERIAL_OPTIONS = Object.assign(Object.assign({}, DEFAULT_OPTIONS), { material: true });
(0, vitest_1.describe)('form schematic (Angular Material, --material)', () => {
    (0, vitest_1.it)('genera el componente en components/<name>-form con todos los archivos', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        (0, vitest_1.expect)(tree.exists('src/app/features/users/components/user-form/user-form.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/users/components/user-form/user-form.html')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/users/components/user-form/user-form.css')).toBe(true);
    }));
    (0, vitest_1.it)('la clase no es un default export y usa el selector correcto', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        (0, vitest_1.expect)(ts).toContain("selector: 'user-form'");
        (0, vitest_1.expect)(ts).toContain('export class UserFormComponent');
        (0, vitest_1.expect)(ts).not.toContain('export default');
    }));
    (0, vitest_1.it)('importa la interfaz del schema con la ruta relativa correcta', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        (0, vitest_1.expect)(ts).toContain("import { UserFormValue } from '../../models/users-models';");
    }));
    (0, vitest_1.it)('marca required en campos sin ? y omite Validators.required en campos opcionales', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        (0, vitest_1.expect)(ts).toContain("name: ['', Validators.required]");
        (0, vitest_1.expect)(ts).toMatch(/age: \[0\]/);
        (0, vitest_1.expect)(ts).not.toMatch(/age: \[0, Validators\.required\]/);
    }));
    (0, vitest_1.it)('genera checkbox para boolean y datepicker para Date, con imports condicionales', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(ts).toContain("import { MatCheckboxModule } from '@angular/material/checkbox';");
        (0, vitest_1.expect)(ts).toContain('MatDatepicker');
        (0, vitest_1.expect)(ts).toContain("import { MatSuffix } from '@angular/material/form-field';");
        (0, vitest_1.expect)(html).toContain('<mat-checkbox formControlName="active">');
        (0, vitest_1.expect)(html).toContain('matDatepicker');
    }));
    (0, vitest_1.it)('no importa modulos de checkbox/datepicker si no hay campos boolean/Date', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree(SIMPLE_MODELS));
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        (0, vitest_1.expect)(ts).not.toContain('MatCheckboxModule');
        (0, vitest_1.expect)(ts).not.toContain('MatDatepicker');
    }));
    (0, vitest_1.it)('marca con TODO los tipos no soportados (array) y los trata como texto', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(ts).toContain('// TODO');
        (0, vitest_1.expect)(ts).toMatch(/tags: \['', Validators\.required\]/);
        (0, vitest_1.expect)(html).toContain('<!-- TODO');
    }));
    (0, vitest_1.it)('respeta las prohibiciones del skill de formularios', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).not.toContain('appearance=');
        (0, vitest_1.expect)(html).not.toContain('mat-flat-button');
        (0, vitest_1.expect)(html).not.toContain('mat-raised-button');
        (0, vitest_1.expect)(html).not.toContain('color="primary"');
    }));
    (0, vitest_1.it)('incluye el patron de reset completo con ngForm', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(ts).toContain("viewChild.required<FormGroupDirective>('ngForm')");
        (0, vitest_1.expect)(html).toContain('#ngForm="ngForm"');
    }));
    (0, vitest_1.it)('respeta interfaceName cuando se especifica', () => __awaiter(void 0, void 0, void 0, function* () {
        const models = `export interface Other {
  x: string;
}
export interface UserFormValue {
  name: string;
}
`;
        const tree = yield runner().runSchematic('form', Object.assign(Object.assign({}, MATERIAL_OPTIONS), { interfaceName: 'Other' }), baseTree(models));
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        (0, vitest_1.expect)(ts).toContain('Other');
        (0, vitest_1.expect)(ts).toContain('x:');
    }));
});
(0, vitest_1.describe)('form schematic (default: HTML nativo, sin --material)', () => {
    (0, vitest_1.it)('sin --material no aparece nada de Angular Material en .ts ni .html', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(ts).not.toMatch(/@angular\/material/);
        (0, vitest_1.expect)(ts).toContain('imports: [');
        (0, vitest_1.expect)(ts).toContain('ReactiveFormsModule');
        (0, vitest_1.expect)(html).not.toContain('mat-form-field');
        (0, vitest_1.expect)(html).not.toContain('mat-checkbox');
        (0, vitest_1.expect)(html).not.toContain('mat-datepicker');
        (0, vitest_1.expect)(html).not.toContain('mat-error');
        (0, vitest_1.expect)(html).not.toContain('matInput');
        (0, vitest_1.expect)(html).not.toContain('matButton');
    }));
    (0, vitest_1.it)('material: false explícito da el mismo resultado que el default', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', Object.assign(Object.assign({}, DEFAULT_OPTIONS), { material: false }), baseTree());
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).not.toContain('mat-form-field');
    }));
    (0, vitest_1.it)('campo Date se genera como input[type=date] con control tipado string (no Date|null)', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        const ts = tree.readContent('src/app/features/users/components/user-form/user-form.ts');
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).toContain('type="date"');
        (0, vitest_1.expect)(html).toContain('formControlName="birthDate"');
        (0, vitest_1.expect)(ts).toMatch(/birthDate: \['', Validators\.required\]/);
        (0, vitest_1.expect)(ts).not.toContain('Date | null');
        (0, vitest_1.expect)(ts).not.toContain('MatDatepicker');
    }));
    (0, vitest_1.it)('botones nativos sin matButton en la variante plain', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).toContain('<button type="button" (click)="cancel()">Cancelar</button>');
        (0, vitest_1.expect)(html).toMatch(/<button type="submit" \[disabled\]="formGroup\.invalid">Guardar<\/button>/);
        (0, vitest_1.expect)(html).not.toContain('matButton');
    }));
    (0, vitest_1.it)('checkbox nativo para boolean en la variante plain', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).toContain('type="checkbox"');
        (0, vitest_1.expect)(html).toContain('formControlName="active"');
        (0, vitest_1.expect)(html).not.toContain('mat-checkbox');
    }));
    (0, vitest_1.it)('muestra error de validacion con un elemento nativo, no mat-error', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        const html = tree.readContent('src/app/features/users/components/user-form/user-form.html');
        (0, vitest_1.expect)(html).toContain('Este campo es obligatorio');
        (0, vitest_1.expect)(html).not.toContain('<mat-error>');
    }));
    (0, vitest_1.it)('genera los mismos nombres de archivo y clase que la variante Material', () => __awaiter(void 0, void 0, void 0, function* () {
        const materialTree = yield runner().runSchematic('form', MATERIAL_OPTIONS, baseTree());
        const plainTree = yield runner().runSchematic('form', DEFAULT_OPTIONS, baseTree());
        for (const ext of ['ts', 'html', 'css']) {
            (0, vitest_1.expect)(materialTree.exists(`src/app/features/users/components/user-form/user-form.${ext}`)).toBe(true);
            (0, vitest_1.expect)(plainTree.exists(`src/app/features/users/components/user-form/user-form.${ext}`)).toBe(true);
        }
    }));
});
(0, vitest_1.describe)('form schematic (validación de argumentos, independiente de --material)', () => {
    (0, vitest_1.it)('falla si el archivo de schema no existe', () => __awaiter(void 0, void 0, void 0, function* () {
        yield (0, vitest_1.expect)(runner().runSchematic('form', Object.assign(Object.assign({}, DEFAULT_OPTIONS), { schema: 'src/app/features/users/models/does-not-exist.ts' }), baseTree())).rejects.toThrow();
    }));
    (0, vitest_1.it)('falla si la interfaz no se encuentra', () => __awaiter(void 0, void 0, void 0, function* () {
        const models = `export interface SomethingElse { x: string; }`;
        yield (0, vitest_1.expect)(runner().runSchematic('form', Object.assign(Object.assign({}, DEFAULT_OPTIONS), { interfaceName: 'DoesNotExist' }), baseTree(models))).rejects.toThrow();
    }));
    (0, vitest_1.it)('falla si la feature indicada en --into no existe', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = schematics_1.Tree.empty();
        tree.create('angular.json', ANGULAR_JSON);
        tree.create('src/app/features/users/models/users-models.ts', USERS_MODELS);
        yield (0, vitest_1.expect)(runner().runSchematic('form', Object.assign(Object.assign({}, DEFAULT_OPTIONS), { into: 'app/features/ghost' }), tree)).rejects.toThrow();
    }));
});
//# sourceMappingURL=index_spec.js.map