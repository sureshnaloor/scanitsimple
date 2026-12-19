/** Employee assignment locations come only from the existing location masters. */
export const EMPLOYEE_LOCATION_TYPES = ['warehouse', 'camp/office', 'project_site'] as const;
export type EmployeeLocationType = (typeof EMPLOYEE_LOCATION_TYPES)[number];

export interface EmployeeLocationOption {
  id: string;
  locationType: EmployeeLocationType;
  label: string;
  aliases: string[];
}

type MasterRow = Record<string, unknown>;
const text = (value: unknown) => String(value ?? '').trim();
const key = (value: unknown) => text(value).toLowerCase();

export function normalizeEmployeeLocationType(value: unknown): EmployeeLocationType | '' {
  switch (key(value)) {
    case 'warehouse': return 'warehouse';
    case 'department':
    case 'office':
    case 'camp':
    case 'office/camp':
    case 'camp/office': return 'camp/office';
    case 'project':
    case 'project_site': return 'project_site';
    default: return '';
  }
}

export function employeeLocationTypeAliases(type: EmployeeLocationType): string[] {
  if (type === 'camp/office') return ['camp/office', 'office/camp', 'office', 'camp', 'department'];
  return type === 'project_site' ? ['project_site', 'project'] : ['warehouse'];
}

export function buildEmployeeLocationOptions(
  cities: MasterRow[],
  premises: MasterRow[],
  projects: MasterRow[]
): EmployeeLocationOption[] {
  const options: EmployeeLocationOption[] = [];
  for (const city of cities) {
    const type = city.kind === 'warehouse' ? 'warehouse' : city.kind === 'department' ? 'camp/office' : '';
    const label = text(city.name);
    if (!type || !label || (type === 'warehouse' && !['dammam', 'jubail'].includes(key(label)))) continue;
    const related = premises.filter((row) =>
      type === 'warehouse' && key(row.townCity) === key(label) &&
      row.premisesKind === 'warehouse'
    );
    options.push({
      id: text(city._id) || label,
      locationType: type,
      label,
      aliases: [label, text(city._id), ...related.flatMap((row) => [
        text(row._id), text(row.locationName),
        [row.locationName, row.buildingTower].filter(Boolean).join(' — '),
      ])].filter(Boolean),
    });
  }
  // Camp / office premises are selectable independently of their city.
  for (const row of premises) {
    if (row.premisesKind === 'warehouse') continue;
    const label = [row.locationName, row.buildingTower, row.townCity].map(text).filter(Boolean).join(' — ');
    if (!label || !text(row.locationName)) continue;
    options.push({
      id: text(row._id) || label,
      locationType: 'camp/office',
      label,
      aliases: [text(row._id), label, text(row.locationName),
        [row.locationName, row.buildingTower].filter(Boolean).join(' — ')].filter(Boolean),
    });
  }
  for (const row of projects) {
    const label = [row.wbs, row.projectname].map(text).filter(Boolean).join(' — ');
    if (!label) continue;
    options.push({
      id: text(row._id) || text(row.wbs),
      locationType: 'project_site',
      label,
      aliases: [text(row._id), label, text(row.wbs), text(row.projectname)].filter(Boolean),
    });
  }
  return options.sort((a, b) => a.label.localeCompare(b.label));
}

export function resolveEmployeeLocation(
  options: EmployeeLocationOption[],
  location: unknown,
  locationType?: unknown
): EmployeeLocationOption | null {
  const type = normalizeEmployeeLocationType(locationType);
  const value = key(location);
  if (!value || (text(locationType) && !type)) return null;
  const typed = options.filter((option) => !type || option.locationType === type);
  const byId = typed.filter((option) => key(option.id) === value);
  const byLabel = typed.filter((option) => key(option.label) === value);
  const candidates = byId.length ? byId : byLabel.length ? byLabel :
    typed.filter((option) => option.aliases.some((alias) => key(alias) === value));
  // A city label can occur in both warehouse and camp/office masters. Never guess.
  return candidates.length === 1 ? candidates[0] : null;
}

export function employeeLocationFilter(
  option: EmployeeLocationOption
): Record<string, unknown> {
  const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const location = { $regex: `^\\s*(?:${option.aliases.map(escaped).join('|')})\\s*$`, $options: 'i' };
  const types = employeeLocationTypeAliases(option.locationType);
  // An explicit nested assignment takes precedence over legacy top-level fields.
  return {
    $and: [
      { $or: [
        { 'employment.locationType': { $in: types } },
        { $and: [
          { 'employment.locationType': { $in: [null] } },
          { locationType: { $in: types } },
        ] },
      ] },
      { $or: [
        { 'employment.location': location },
        { $and: [
          { 'employment.location': { $in: [null] } },
          { location },
        ] },
      ] },
    ],
  };
}
