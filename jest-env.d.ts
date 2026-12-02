// Jest globals (describe, it, expect) for test files under TypeScript 6.
/// <reference types="jest" />

// Node built-in used by tests to check base64 output.
declare const Buffer: { from(data: string, encoding: string): { toString(encoding: string): string } };
