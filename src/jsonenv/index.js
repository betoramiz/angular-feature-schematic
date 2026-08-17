"use strict";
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
exports.jsonenv = jsonenv;
const schematics_1 = require("@angular-devkit/schematics");
const core_1 = require("@angular-devkit/core");
const ts_morph_1 = require("ts-morph");
const workspace_1 = require("@schematics/angular/utility/workspace");
const ZOD_VERSION = '^4.4.3';
function ensureNamedImports(sourceFile, moduleSpecifier, names) {
    const existing = sourceFile.getImportDeclaration((decl) => decl.getModuleSpecifierValue() === moduleSpecifier);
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
function findProvidersArray(sourceFile) {
    const candidates = sourceFile.getVariableDeclarations().filter((decl) => {
        const typeNode = decl.getTypeNode();
        const isTypedApplicationConfig = (typeNode === null || typeNode === void 0 ? void 0 : typeNode.getText()) === 'ApplicationConfig';
        const isNamedAppConfig = decl.getName() === 'appConfig';
        return isTypedApplicationConfig || isNamedAppConfig;
    });
    for (const decl of candidates) {
        const objLiteral = decl.getInitializerIfKind(ts_morph_1.SyntaxKind.ObjectLiteralExpression);
        if (!objLiteral) {
            continue;
        }
        const providersProp = objLiteral.getProperty('providers');
        if (!providersProp || !ts_morph_1.Node.isPropertyAssignment(providersProp)) {
            continue;
        }
        const arr = providersProp.getInitializerIfKind(ts_morph_1.SyntaxKind.ArrayLiteralExpression);
        if (arr) {
            return arr;
        }
    }
    return undefined;
}
function wireAppConfig(appConfigPath) {
    return (tree, context) => {
        if (!tree.exists(appConfigPath)) {
            context.logger.warn(`No se encontró ${appConfigPath}; se omite el registro automático de EnvironmentService. Regístralo manualmente.`);
            return tree;
        }
        const buffer = tree.read(appConfigPath);
        if (!buffer) {
            throw new schematics_1.SchematicsException(`No se pudo leer ${appConfigPath}`);
        }
        const content = buffer.toString('utf-8');
        const project = new ts_morph_1.Project({
            useInMemoryFileSystem: true,
            manipulationSettings: { quoteKind: ts_morph_1.QuoteKind.Single },
        });
        const sourceFile = project.createSourceFile(appConfigPath, content);
        ensureNamedImports(sourceFile, '@angular/core', ['inject', 'provideAppInitializer']);
        ensureNamedImports(sourceFile, '@shared-services/environment.service', ['EnvironmentService']);
        const providersArray = findProvidersArray(sourceFile);
        if (!providersArray) {
            throw new schematics_1.SchematicsException(`No se encontró un objeto de configuración con una propiedad 'providers' (array) en ${appConfigPath}.`);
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
function addZodDependency() {
    return (tree, context) => {
        var _a;
        const pkgPath = 'package.json';
        if (!tree.exists(pkgPath)) {
            context.logger.warn(`No se encontró ${pkgPath} en la raíz del workspace; agrega "zod" como dependencia manualmente (npm install zod).`);
            return tree;
        }
        const buffer = tree.read(pkgPath);
        if (!buffer) {
            throw new schematics_1.SchematicsException(`No se pudo leer ${pkgPath}`);
        }
        const pkg = JSON.parse(buffer.toString('utf-8'));
        (_a = pkg.dependencies) !== null && _a !== void 0 ? _a : (pkg.dependencies = {});
        if (pkg.dependencies['zod']) {
            return tree;
        }
        pkg.dependencies['zod'] = ZOD_VERSION;
        tree.overwrite(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
        context.logger.info('Se agregó "zod" a package.json. Ejecuta npm install para instalarlo.');
        return tree;
    };
}
function jsonenv(options) {
    return (tree, _context) => __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const workspace = yield (0, workspace_1.getWorkspace)(tree);
        const projectName = options.project;
        if (!projectName) {
            throw new schematics_1.SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
        }
        const project = workspace.projects.get(projectName);
        if (!project) {
            throw new schematics_1.SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
        }
        const projectRoot = (_a = project.root) !== null && _a !== void 0 ? _a : '';
        const sourceRoot = (_b = project.sourceRoot) !== null && _b !== void 0 ? _b : (0, core_1.join)((0, core_1.normalize)(projectRoot), 'src');
        const assetsDest = (0, core_1.join)((0, core_1.normalize)(projectRoot), 'public/assets');
        const appConfigPath = (0, core_1.join)((0, core_1.normalize)(sourceRoot), 'app/app.config.ts');
        const assetsTemplate = (0, schematics_1.apply)((0, schematics_1.url)('./files/assets'), [(0, schematics_1.move)(assetsDest)]);
        const appTemplate = (0, schematics_1.apply)((0, schematics_1.url)('./files/app'), [(0, schematics_1.move)((0, core_1.join)((0, core_1.normalize)(sourceRoot), 'app'))]);
        return (0, schematics_1.chain)([
            (0, schematics_1.mergeWith)(assetsTemplate),
            (0, schematics_1.mergeWith)(appTemplate),
            wireAppConfig(appConfigPath),
            addZodDependency(),
        ]);
    });
}
//# sourceMappingURL=index.js.map