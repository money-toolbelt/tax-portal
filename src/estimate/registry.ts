// The data root's registry of who sends tax forms (`entities.json`), read
// once for every screen that names them.

export interface RegistryEntity {
  id?: string;
  name?: string;
  kind?: string;
  expected_forms?: string[];
  status?: string;
}

/** The registry's entries: null when the file is missing, none when it does
 *  not read. */
export function entitiesIn(files: Record<string, string>): RegistryEntity[] | null {
  const text = files["entities.json"];
  if (text === undefined) return null;
  try {
    const v = JSON.parse(text) as { entities?: unknown };
    return Array.isArray(v.entities) ? (v.entities as RegistryEntity[]) : [];
  } catch {
    return [];
  }
}

export interface Employer {
  name: string;
  status?: string;
}

/** The employers among the registry's entries. */
export function employersOf(entities: RegistryEntity[] | null): Employer[] {
  return (entities ?? [])
    .filter((e) => e.kind === "employer" && typeof e.name === "string")
    .map((e) => ({ name: e.name as string, status: typeof e.status === "string" ? e.status : undefined }));
}
