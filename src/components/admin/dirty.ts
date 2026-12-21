// Tracks whether the open editor has unsaved edits, so navigation links can ask before throwing them away.
let dirty = false;
export const setDirty = (value: boolean) => {
  dirty = value;
};
export const isDirty = () => dirty;
