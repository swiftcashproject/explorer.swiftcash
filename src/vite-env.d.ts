/// <reference types="vite/client" />

declare module '*.json' {
  const value: unknown;
  export default value;
}

declare module 'qr-code-styling' {
  import type { Options } from 'qr-code-styling/lib/types';
  export default class QRCodeStyling {
    constructor(options: Options);
    append(container: HTMLElement): void;
    update(options: Partial<Options>): void;
  }
  export type { Options };
}
