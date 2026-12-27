import { DataTypes, type Model, type ModelAttributeColumnOptions } from 'sequelize';

/** Un BIGINT dépasse la précision d'un nombre JavaScript : il est toujours manipulé en chaîne. */
export function identifiant(nom: string) {
  return {
    type: DataTypes.BIGINT.UNSIGNED,
    get(this: Model): string | null | undefined {
      const valeur = this.getDataValue(nom) as string | number | null | undefined;
      return valeur == null ? valeur : String(valeur);
    },
  } satisfies ModelAttributeColumnOptions;
}

export const clePrimaire = (nom: string) => ({
  ...identifiant(nom),
  primaryKey: true,
  autoIncrement: true,
});
