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
function baseTree() {
    const tree = schematics_1.Tree.empty();
    tree.create('angular.json', ANGULAR_JSON);
    tree.create('src/app/app.config.ts', APP_CONFIG);
    tree.create('package.json', PACKAGE_JSON);
    return tree;
}
function runner() {
    return new testing_1.SchematicTestRunner('schematics', collectionPath);
}
(0, vitest_1.describe)('jsonenv schematic', () => {
    (0, vitest_1.it)('genera el par de JSON de environment en public/assets', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
        (0, vitest_1.expect)(tree.exists('public/assets/environment.json')).toBe(true);
        (0, vitest_1.expect)(tree.exists('public/assets/environment.template.json')).toBe(true);
        (0, vitest_1.expect)(JSON.parse(tree.readContent('public/assets/environment.json'))).toEqual({
            apiUrl: 'http://localhost:5255/api',
        });
        (0, vitest_1.expect)(JSON.parse(tree.readContent('public/assets/environment.template.json'))).toEqual({
            apiUrl: '${API_URL}',
        });
    }));
    (0, vitest_1.it)('genera el modelo zod y el EnvironmentService', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
        (0, vitest_1.expect)(tree.exists('src/app/shared/models/environment-config.ts')).toBe(true);
        (0, vitest_1.expect)(tree.exists('src/app/shared/services/environment.service.ts')).toBe(true);
        const model = tree.readContent('src/app/shared/models/environment-config.ts');
        (0, vitest_1.expect)(model).toContain('environmentConfigSchema');
        (0, vitest_1.expect)(model).toContain("from 'zod'");
        const service = tree.readContent('src/app/shared/services/environment.service.ts');
        (0, vitest_1.expect)(service).toContain('export class EnvironmentService');
        (0, vitest_1.expect)(service).toContain('@shared-model/environment-config');
        (0, vitest_1.expect)(service).toContain('loadConfig');
    }));
    (0, vitest_1.it)('registra EnvironmentService en app.config.ts', () => __awaiter(void 0, void 0, void 0, function* () {
        var _a;
        const tree = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
        const appConfig = tree.readContent('src/app/app.config.ts');
        (0, vitest_1.expect)(appConfig).toMatch(/import \{[^}]*inject[^}]*\} from '@angular\/core';/);
        (0, vitest_1.expect)(appConfig).toMatch(/import \{[^}]*provideAppInitializer[^}]*\} from '@angular\/core';/);
        (0, vitest_1.expect)(appConfig).toContain("import { EnvironmentService } from '@shared-services/environment.service';");
        (0, vitest_1.expect)(appConfig).toMatch(/provideAppInitializer\(\(\) => inject\(EnvironmentService\)\.loadConfig\(\)\)/);
        // los providers previos siguen presentes
        (0, vitest_1.expect)(appConfig).toContain('provideBrowserGlobalErrorListeners()');
        (0, vitest_1.expect)(appConfig).toContain('provideRouter(routes)');
        // no se duplica el import de '@angular/core'
        const coreImportMatches = (_a = appConfig.match(/from '@angular\/core';/g)) !== null && _a !== void 0 ? _a : [];
        (0, vitest_1.expect)(coreImportMatches.length).toBe(1);
    }));
    (0, vitest_1.it)('es idempotente al correr dos veces', () => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b;
        const firstRun = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
        const secondRun = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, firstRun);
        const appConfig = secondRun.readContent('src/app/app.config.ts');
        const providerMatches = (_a = appConfig.match(/inject\(EnvironmentService\)\.loadConfig\(\)/g)) !== null && _a !== void 0 ? _a : [];
        (0, vitest_1.expect)(providerMatches.length).toBe(1);
        const coreImportMatches = (_b = appConfig.match(/from '@angular\/core';/g)) !== null && _b !== void 0 ? _b : [];
        (0, vitest_1.expect)(coreImportMatches.length).toBe(1);
        const pkg = JSON.parse(secondRun.readContent('package.json'));
        (0, vitest_1.expect)(pkg.dependencies.zod).toBeDefined();
    }));
    (0, vitest_1.it)('agrega zod a package.json sin tocar dependencias existentes', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, baseTree());
        const pkg = JSON.parse(tree.readContent('package.json'));
        (0, vitest_1.expect)(pkg.dependencies.zod).toBeDefined();
        (0, vitest_1.expect)(pkg.dependencies['@angular/core']).toBe('^22.0.0');
    }));
    (0, vitest_1.it)('no lanza si falta app.config.ts, pero igual genera el resto', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = baseTree();
        tree.delete('src/app/app.config.ts');
        const result = yield runner().runSchematic('jsonenv', { project: 'demo-app' }, tree);
        (0, vitest_1.expect)(result.exists('public/assets/environment.json')).toBe(true);
        (0, vitest_1.expect)(result.exists('src/app/shared/services/environment.service.ts')).toBe(true);
    }));
    (0, vitest_1.it)('lanza si no se pasa --project y no se puede inferir', () => __awaiter(void 0, void 0, void 0, function* () {
        const tree = baseTree();
        yield (0, vitest_1.expect)(runner().runSchematic('jsonenv', {}, tree)).rejects.toThrow();
    }));
});
//# sourceMappingURL=index_spec.js.map