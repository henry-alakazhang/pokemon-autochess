import * as Phaser from 'phaser';

// Add Phaser to the global because ESM won't do it by itself.
(globalThis as unknown as { Phaser: typeof Phaser }).Phaser = Phaser;
