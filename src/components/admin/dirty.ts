// Tracks whether the open editor has unsaved edits, so navigation can ask before throwing them away.
let dirty = false;
export const setDirty = (value: boolean) => {
  dirty = value;
};
export const isDirty = () => dirty;

const PROJECTS = "#/content/projects";
/** Moving between the project list and one project keeps the same draft, so nothing would be lost. */
export const keepsDraft = (from: string, to: string) => [from, to].every((hash) => hash === PROJECTS || hash.startsWith(`${PROJECTS}/`));
