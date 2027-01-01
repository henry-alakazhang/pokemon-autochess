import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../scenes/game/board-layout';
import { DragArea, useDrag } from './useDrag';

const onDrop = jest.fn();
const onClick = jest.fn();

function Draggable({ disabled }: { disabled?: boolean }) {
  const { drag, dragProps } = useDrag({ disabled, onDrop });
  return (
    <button onClick={onClick} {...dragProps}>
      {drag && `${drag.offset.x},${drag.offset.y}`}
    </button>
  );
}

describe('useDrag', () => {
  let root: Root;
  let button: HTMLButtonElement;

  const render = (disabled = false) => {
    // The canvas is at 100,50 in the window, at half its size
    const area = document.createElement('div');
    area.getBoundingClientRect = () =>
      new DOMRect(100, 50, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    act(() =>
      root.render(
        <DragArea value={{ current: area }}>
          <Draggable disabled={disabled} />
        </DragArea>
      )
    );
    button = document.querySelector('button')!;
    button.setPointerCapture = () => undefined;
  };
  const fire = (type: string, clientX = 0, clientY = 0) =>
    act(() => {
      button.dispatchEvent(
        new MouseEvent(type, { bubbles: true, clientX, clientY })
      );
    });

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    globalThis.DOMRect ??= class {
      constructor(
        public left: number,
        public top: number,
        public width: number,
        public height: number
      ) {}
    } as unknown as typeof DOMRect;
    jest.clearAllMocks();
    const container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    render();
  });
  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = '';
  });

  test('should drop in canvas pixels, without clicking', () => {
    fire('pointerdown', 110, 60);
    fire('pointermove', 150, 90);
    expect(button.textContent).toBe('80,60');
    fire('pointerup', 150, 90);
    fire('click');
    expect(onDrop).toHaveBeenCalledWith({ x: 100, y: 80 });
    expect(onClick).not.toHaveBeenCalled();
    expect(button.textContent).toBe('');

    fire('click');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('should still click if it barely moves', () => {
    fire('pointerdown', 110, 60);
    fire('pointermove', 112, 61);
    fire('pointerup', 112, 61);
    fire('click');
    expect(onDrop).not.toHaveBeenCalled();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['it gets disabled', () => render(true)],
    [
      'the window loses focus',
      () => act(() => void window.dispatchEvent(new Event('blur'))),
    ],
    ['the browser cancels it', () => fire('pointercancel')],
  ])('should let go when %s', (_, interrupt) => {
    fire('pointerdown', 110, 60);
    fire('pointermove', 150, 90);
    interrupt();
    expect(button.textContent).toBe('');
    fire('pointermove', 160, 90);
    fire('pointerup', 160, 90);
    expect(onDrop).not.toHaveBeenCalled();
  });
});
