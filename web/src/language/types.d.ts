declare module "virtual:script-types" {
  /** The type files the script editor's language service reads, by path. */
  const files: Record<string, string>;
  export default files;
}
