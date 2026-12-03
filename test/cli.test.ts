import { describe, it, expect } from 'vitest';
import { parseArgs } from '../src/cli.js';

describe('CLI arg parsing', () => {
  it('parses run command with archive, port and out', () => {
    const args = parseArgs(['run', './assets/level.zip', '--port', '5173', '--out', 'decisions.json']);
    expect(args.command).toBe('run');
    expect(args.archive).toBe('./assets/level.zip');
    expect(args.port).toBe(5173);
    expect(args.out).toBe('decisions.json');
  });

  it('defaults port to 5173', () => {
    const args = parseArgs(['run', 'a.zip']);
    expect(args.port).toBe(5173);
  });

  it('throws on unknown argument', () => {
    expect(() => parseArgs(['run', 'a.zip', '--bogus'])).toThrow();
  });

  it('help command', () => {
    expect(parseArgs(['help']).help).toBe(true);
  });
});

describe('CLI version and errors', () => {
  it('parses --version', () => {
    const args = parseArgs(['--version']);
    expect(args.version).toBe(true);
  });

  it('parses --version after run', () => {
    const args = parseArgs(['run', 'a.zip', '--version']);
    expect(args.version).toBe(true);
    expect(args.command).toBe('run');
  });
});
