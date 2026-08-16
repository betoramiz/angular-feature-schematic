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
exports.feature = feature;
const schematics_1 = require("@angular-devkit/schematics");
const core_1 = require("@angular-devkit/core");
const ts_morph_1 = require("ts-morph");
const workspace_1 = require("@schematics/angular/utility/workspace");
const parse_name_1 = require("@schematics/angular/utility/parse-name");
const APP_ROUTES_PATH = 'src/app/app.routes.ts';
function addFeatureToAppRoutes(featureName, featureDirRelativeToApp) {
    return (tree, context) => {
        var _a;
        if (!tree.exists(APP_ROUTES_PATH)) {
            context.logger.warn(`No se encontró ${APP_ROUTES_PATH}; se omite el registro automático de la ruta. Registrala manualmente.`);
            return tree;
        }
        const buffer = tree.read(APP_ROUTES_PATH);
        if (!buffer) {
            throw new schematics_1.SchematicsException(`No se pudo leer ${APP_ROUTES_PATH}`);
        }
        const content = buffer.toString('utf-8');
        const project = new ts_morph_1.Project({
            useInMemoryFileSystem: true,
            manipulationSettings: { quoteKind: ts_morph_1.QuoteKind.Single },
        });
        const sourceFile = project.createSourceFile(APP_ROUTES_PATH, content);
        const routePath = core_1.strings.dasherize(featureName);
        const importIdentifier = `${core_1.strings.camelize(featureName)}Routes`;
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
        const routesArray = (_a = sourceFile
            .getVariableDeclarations()
            .find((decl) => decl.getName() === 'routes')) === null || _a === void 0 ? void 0 : _a.getInitializerIfKind(ts_morph_1.SyntaxKind.ArrayLiteralExpression);
        if (!routesArray) {
            throw new schematics_1.SchematicsException(`No se encontró el array 'routes' en ${APP_ROUTES_PATH}`);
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
function feature(options) {
    return (tree, _context) => __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const workspace = yield (0, workspace_1.getWorkspace)(tree);
        const projectName = (_a = options.project) !== null && _a !== void 0 ? _a : workspace.extensions.defaultProject;
        if (!projectName) {
            throw new schematics_1.SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
        }
        const project = workspace.projects.get(projectName);
        if (!project) {
            throw new schematics_1.SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
        }
        const defaultBasePath = `${(0, workspace_1.buildDefaultPath)(project)}/features`;
        const parsedName = (0, parse_name_1.parseName)((_b = options.path) !== null && _b !== void 0 ? _b : defaultBasePath, options.name);
        // The feature lives in its own folder, named after itself (e.g. features/admin/users/users.ts).
        const featureDestPath = `${parsedName.path}/${core_1.strings.dasherize(parsedName.name)}`;
        const templateSource = (0, schematics_1.apply)((0, schematics_1.url)('./files'), [
            (0, schematics_1.applyTemplates)(Object.assign(Object.assign(Object.assign({}, core_1.strings), options), { name: parsedName.name })),
            (0, schematics_1.move)(featureDestPath),
        ]);
        // Path of the generated feature folder relative to src/app, for the app.routes.ts import.
        const featureDirRelativeToApp = featureDestPath.replace(/^\/?src\/app\//, '');
        return (0, schematics_1.chain)([
            (0, schematics_1.mergeWith)(templateSource),
            addFeatureToAppRoutes(parsedName.name, featureDirRelativeToApp),
        ]);
    });
}
//# sourceMappingURL=index.js.map