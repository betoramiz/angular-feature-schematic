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
exports.form = form;
const schematics_1 = require("@angular-devkit/schematics");
const core_1 = require("@angular-devkit/core");
const ts_morph_1 = require("ts-morph");
const workspace_1 = require("@schematics/angular/utility/workspace");
function mapTsTypeToControl(tsType) {
    switch (tsType) {
        case 'string':
            return { controlType: 'text', needsTodo: false };
        case 'number':
            return { controlType: 'number', needsTodo: false };
        case 'boolean':
            return { controlType: 'checkbox', needsTodo: false };
        case 'Date':
            return { controlType: 'date', needsTodo: false };
        default:
            return { controlType: 'text', needsTodo: true };
    }
}
function form(options) {
    return (tree, context) => __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        const workspace = yield (0, workspace_1.getWorkspace)(tree);
        const projectName = (_a = options.project) !== null && _a !== void 0 ? _a : workspace.extensions.defaultProject;
        if (!projectName) {
            throw new schematics_1.SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
        }
        const project = workspace.projects.get(projectName);
        if (!project) {
            throw new schematics_1.SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
        }
        const schemaPath = (0, core_1.normalize)(options.schema.startsWith('/') ? options.schema : `/${options.schema}`);
        if (!tree.exists(schemaPath)) {
            throw new schematics_1.SchematicsException(`No se encontró el archivo de schema '${options.schema}'.`);
        }
        const schemaBuffer = tree.read(schemaPath);
        if (!schemaBuffer) {
            throw new schematics_1.SchematicsException(`No se pudo leer el archivo de schema '${options.schema}'.`);
        }
        const tsProject = new ts_morph_1.Project({
            useInMemoryFileSystem: true,
            manipulationSettings: { quoteKind: ts_morph_1.QuoteKind.Single },
        });
        const sourceFile = tsProject.createSourceFile(schemaPath, schemaBuffer.toString('utf-8'));
        const defaultInterfaceName = `${core_1.strings.classify(options.name)}FormValue`;
        const iface = options.interfaceName
            ? sourceFile.getInterface(options.interfaceName)
            : (_b = sourceFile.getInterface(defaultInterfaceName)) !== null && _b !== void 0 ? _b : sourceFile.getInterfaces()[0];
        if (!iface) {
            throw new schematics_1.SchematicsException(`No se encontró ninguna interfaz${options.interfaceName ? ` llamada '${options.interfaceName}'` : ''} en '${options.schema}'.`);
        }
        const interfaceName = iface.getName();
        const fields = iface.getProperties().map((p) => {
            var _a, _b;
            const tsType = (_b = (_a = p.getTypeNode()) === null || _a === void 0 ? void 0 : _a.getText()) === null || _b === void 0 ? void 0 : _b.trim();
            const { controlType, needsTodo } = mapTsTypeToControl(tsType);
            return {
                name: p.getName(),
                tsType: tsType !== null && tsType !== void 0 ? tsType : 'unknown',
                controlType,
                required: !p.hasQuestionToken(),
                needsTodo,
            };
        });
        if (fields.length === 0) {
            context.logger.warn(`La interfaz '${interfaceName}' no tiene propiedades; se generará un formulario vacío.`);
        }
        const hasCheckboxField = fields.some((f) => f.controlType === 'checkbox');
        const hasDateField = fields.some((f) => f.controlType === 'date');
        const hasTodoField = fields.some((f) => f.needsTodo);
        if (hasDateField && options.material) {
            context.logger.info('El formulario usa un datepicker: agrega provideNativeDateAdapter() y MAT_DATE_LOCALE en los providers del componente de página (no del form).');
        }
        const sourceRoot = (_c = project.sourceRoot) !== null && _c !== void 0 ? _c : 'src';
        const intoPath = options.into.replace(/^\/+/, '').replace(/\/+$/, '');
        const featureRoot = (0, core_1.normalize)(`/${sourceRoot}/${intoPath}`);
        const featureDir = tree.getDir(featureRoot);
        if (featureDir.subdirs.length === 0 && featureDir.subfiles.length === 0) {
            throw new schematics_1.SchematicsException(`La feature en '${options.into}' no existe. Verifica la ruta pasada en --into.`);
        }
        const dasherizedName = core_1.strings.dasherize(options.name);
        const componentDestPath = (0, core_1.normalize)(`${featureRoot}/components/${dasherizedName}-form`);
        const schemaModulePath = schemaPath.replace(/\.ts$/, '');
        let importSpecifier = (0, core_1.relative)((0, core_1.normalize)(componentDestPath), (0, core_1.normalize)(schemaModulePath)).replace(/\\/g, '/');
        if (!importSpecifier.startsWith('.')) {
            importSpecifier = `./${importSpecifier}`;
        }
        const templateSource = (0, schematics_1.apply)((0, schematics_1.url)(options.material ? './files/material' : './files/plain'), [
            (0, schematics_1.applyTemplates)(Object.assign(Object.assign(Object.assign({}, core_1.strings), options), { name: options.name, fields,
                interfaceName, formValueImportPath: importSpecifier, hasCheckboxField,
                hasDateField,
                hasTodoField })),
            (0, schematics_1.move)(componentDestPath),
        ]);
        return (0, schematics_1.chain)([(0, schematics_1.mergeWith)(templateSource)]);
    });
}
//# sourceMappingURL=index.js.map