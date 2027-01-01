import {
  createContext,
  MouseEvent,
  PointerEvent,
  RefObject,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { DRAG_DISTANCE, getCanvasCoords } from '../../scenes/game/board-layout';
import type { Coords } from '../../scenes/game/combat/combat.helpers';

/** The element that covers the canvas, for working out where things are dropped on it */
export const DragArea = createContext<RefObject<HTMLElement | null>>({
  current: null,
});

interface Drag {
  /** Where the pointer is */
  point: Coords;
  /** How far it's been dragged */
  offset: Coords;
}

interface Options {
  /** Also lets go of anything that's being dragged */
  disabled?: boolean;
  onDrop: (point: Coords) => void;
}

/**
 * Makes an element draggable. Spread `dragProps` on the element, and use `drag` to draw it
 * while it's being dragged. All positions are in canvas pixels.
 *
 * The element also needs `touch-action: none` to be dragged on a touchscreen.
 */
export function useDrag({ disabled = false, onDrop }: Options) {
  const area = useContext(DragArea);
  const start = useRef<Coords>(undefined);
  const wasDragged = useRef(false);
  const [drag, setDrag] = useState<Drag>();

  const cancelDrag = useCallback(() => {
    start.current = undefined;
    setDrag(undefined);
  }, []);

  useEffect(() => {
    if (disabled) {
      return;
    }
    window.addEventListener('blur', cancelDrag);
    return () => {
      window.removeEventListener('blur', cancelDrag);
      cancelDrag();
    };
  }, [disabled, cancelDrag]);

  const getPoint = (event: PointerEvent) =>
    getCanvasCoords(event, area.current!.getBoundingClientRect());

  const dragProps = {
    onPointerDown(event: PointerEvent) {
      wasDragged.current = false;
      if (event.button === 0 && !disabled) {
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = getPoint(event);
      }
    },
    onPointerMove(event: PointerEvent) {
      if (!start.current) {
        return;
      }
      const point = getPoint(event);
      const offset = {
        x: point.x - start.current.x,
        y: point.y - start.current.y,
      };
      if (drag || Math.hypot(offset.x, offset.y) >= DRAG_DISTANCE) {
        wasDragged.current = true;
        setDrag({ point, offset });
      }
    },
    onPointerUp(event: PointerEvent) {
      const isDropped = start.current && drag;
      cancelDrag();
      if (isDropped) {
        onDrop(getPoint(event));
      }
    },
    onPointerCancel() {
      wasDragged.current = false;
      cancelDrag();
    },
    // The browser's own image dragging would cancel ours
    onDragStart(event: MouseEvent) {
      event.preventDefault();
    },
    // Letting go of a drag also counts as a click
    onClickCapture(event: MouseEvent) {
      if (wasDragged.current) {
        wasDragged.current = false;
        event.stopPropagation();
      }
    },
  };

  return { drag, dragProps, cancelDrag };
}
