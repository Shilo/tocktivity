declare module 'pdfmake/build/pdfmake' {
  const pdfMake: {
    fonts: Record<string, Record<string, string>>;
    addVirtualFileSystem(vfs: Record<string, string>): void;
    setUrlAccessPolicy(cb: (url: string) => boolean): void;
    createPdf(dd: unknown): { getBuffer(): Promise<Uint8Array>; getBlob(): Promise<Blob> };
  };
  export default pdfMake;
}
