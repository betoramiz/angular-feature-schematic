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
const APP_ROUTES = `import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
];
`;
function baseTree() {
    const tree = schematics_1.Tree.empty();
    tree.create('angular.json', ANGULAR_JSON);
    tree.create('src/app/app.routes.ts', APP_ROUTES);
    return tree;
}
function runner() {
    return new testing_1.SchematicTestRunner('schematics', collectionPath);
}
(0, vitest_1.describe)('feature schematic', () => {
    (0, vitest_1.it)('genera todos los archivos con solo pasar --name', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('feature', { name: 'orders', project: 'demo-app' }, baseTree());
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/orders.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/orders.html')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/orders.css')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/orders-service.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/orders-facade.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/routes.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/models/orders-models.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/models/orders-dtos.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/models/mappers.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/resolvers/get-all-orders.resolver.ts')).toBe(false);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/resolvers/.gitkeep')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/orders/components/.gitkeep')).toBe(true);
        const page = tree.readContent('src/app/features/orders/orders.ts');
        (0, vitest_1.expect)(page).toContain('export default class Orders');
        const routesFile = tree.readContent('src/app/features/orders/routes.ts');
        (0, vitest_1.expect)(routesFile).toContain('export default routes');
    }));
    (0, vitest_1.it)('registra la feature en app.routes.ts con loadChildren', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('feature', { name: 'orders', project: 'demo-app' }, baseTree());
        const appRoutes = tree.readContent('src/app/app.routes.ts');
        (0, vitest_1.expect)(appRoutes).toContain("import ordersRoutes from './features/orders/routes';");
        (0, vitest_1.expect)(appRoutes).toMatch(/path:\s*'orders',\s*loadChildren:\s*\(\)\s*=>\s*ordersRoutes/);
    }));
    (0, vitest_1.it)('soporta subcarpetas anidadas (admin/users)', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('feature', { name: 'admin/users', project: 'demo-app' }, baseTree());
        (0, vitest_1.expect)(tree.exists('src/app/features/admin/users/users.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/admin/users/users-service.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/features/admin/users/routes.ts')).toBe(true);
        const appRoutes = tree.readContent('src/app/app.routes.ts');
        (0, vitest_1.expect)(appRoutes).toContain("import usersRoutes from './features/admin/users/routes';");
    }));
});
//# sourceMappingURL=index_spec.js.map