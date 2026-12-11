// The per-language texts made by tooling/split-texts.ts.
declare module 'virtual:texts-loaders' {
  const loaders: Partial<Record<string, () => Promise<{ default: Readonly<Record<string, string>> }>>>;
  export default loaders;
}
