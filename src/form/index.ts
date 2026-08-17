import {
  apply,
  applyTemplates,
  chain,
  mergeWith,
  move,
  Rule,
  SchematicContext,
  SchematicsException,
  Tree,
  url,
} from '@angular-devkit/schematics';
import { normalize, relative, strings } from '@angular-devkit/core';
import { Project, PropertySignature, QuoteKind } from 'ts-morph';
import { getWorkspace } from '@schematics/angular/utility/workspace';
import { Options } from './schema';

type ControlType = 'text' | 'number' | 'checkbox' | 'date';

interface FieldSpec {
  name: string;
  tsType: string;
  controlType: ControlType;
  required: boolean;
  needsTodo: boolean;
}

function mapTsTypeToControl(tsType: string | undefined): { controlType: ControlType; needsTodo: boolean } {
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

export function form(options: Options): Rule {
  return async (tree: Tree, context: SchematicContext) => {
    const workspace = await getWorkspace(tree);
    const projectName = options.project ?? (workspace.extensions.defaultProject as string | undefined);

    if (!projectName) {
      throw new SchematicsException('No se pudo determinar el proyecto Angular destino. Utiliza --project.');
    }

    const project = workspace.projects.get(projectName);
    if (!project) {
      throw new SchematicsException(`El proyecto '${projectName}' no existe en angular.json.`);
    }

    const schemaPath = normalize(options.schema.startsWith('/') ? options.schema : `/${options.schema}`);
    if (!tree.exists(schemaPath)) {
      throw new SchematicsException(`No se encontró el archivo de schema '${options.schema}'.`);
    }

    const schemaBuffer = tree.read(schemaPath);
    if (!schemaBuffer) {
      throw new SchematicsException(`No se pudo leer el archivo de schema '${options.schema}'.`);
    }

    const tsProject = new Project({
      useInMemoryFileSystem: true,
      manipulationSettings: { quoteKind: QuoteKind.Single },
    });
    const sourceFile = tsProject.createSourceFile(schemaPath, schemaBuffer.toString('utf-8'));

    const defaultInterfaceName = `${strings.classify(options.name)}FormValue`;
    const iface = options.interfaceName
      ? sourceFile.getInterface(options.interfaceName)
      : sourceFile.getInterface(defaultInterfaceName) ?? sourceFile.getInterfaces()[0];

    if (!iface) {
      throw new SchematicsException(
        `No se encontró ninguna interfaz${
          options.interfaceName ? ` llamada '${options.interfaceName}'` : ''
        } en '${options.schema}'.`,
      );
    }
    const interfaceName = iface.getName();

    const fields: FieldSpec[] = iface.getProperties().map((p: PropertySignature) => {
      const tsType = p.getTypeNode()?.getText()?.trim();
      const { controlType, needsTodo } = mapTsTypeToControl(tsType);
      return {
        name: p.getName(),
        tsType: tsType ?? 'unknown',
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
      context.logger.info(
        'El formulario usa un datepicker: agrega provideNativeDateAdapter() y MAT_DATE_LOCALE en los providers del componente de página (no del form).',
      );
    }

    const sourceRoot = project.sourceRoot ?? 'src';
    const intoPath = options.into.replace(/^\/+/, '').replace(/\/+$/, '');
    const featureRoot = normalize(`/${sourceRoot}/${intoPath}`);

    const featureDir = tree.getDir(featureRoot);
    if (featureDir.subdirs.length === 0 && featureDir.subfiles.length === 0) {
      throw new SchematicsException(`La feature en '${options.into}' no existe. Verifica la ruta pasada en --into.`);
    }

    const dasherizedName = strings.dasherize(options.name);
    const componentDestPath = normalize(`${featureRoot}/components/${dasherizedName}-form`);

    const schemaModulePath = schemaPath.replace(/\.ts$/, '');
    let importSpecifier = relative(normalize(componentDestPath), normalize(schemaModulePath)).replace(/\\/g, '/');
    if (!importSpecifier.startsWith('.')) {
      importSpecifier = `./${importSpecifier}`;
    }

    const templateSource = apply(url(options.material ? './files/material' : './files/plain'), [
      applyTemplates({
        ...strings,
        ...options,
        name: options.name,
        fields,
        interfaceName,
        formValueImportPath: importSpecifier,
        hasCheckboxField,
        hasDateField,
        hasTodoField,
      }),
      move(componentDestPath),
    ]);

    return chain([mergeWith(templateSource)]);
  };
}
