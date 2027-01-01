import {
  createContext,
  CSSProperties,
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

interface Options {
  /** Also lets go of anything that's being dragged */
  disabled?: boolean;
  /** Called with the pointer position in canvas pixels */
  onDrop: (point: Coords) => void;
}

/**
 * Makes an element draggable. Pass dragProps to the element.
 * The location of the element is automatically handled by the hook.
 *
 * NOTE: Element needs a CSS position to show up properly
 */
export function useDrag({ disabled = false, onDrop }: Options) {
  const area = useContext(DragArea);
  const start = useRef<Coords>(undefined);
  const wasDragged = useRef(false);
  const [offset, setOffset] = useState<Coords>();

  const cancelDrag = useCallback(() => {
    start.current = undefined;
    setOffset(undefined);
  }, []);

  // automatically cancel drag when window is unfocused.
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

  const style: CSSProperties = {
    // Set touch-action: none to make this drag work for touchscreens
    touchAction: disabled ? undefined : 'none',
    ...(offset && {
      // shift item based on how far it's been dragged
      translate: `${offset.x}px ${offset.y}px`,
      // pop it above everything else
      zIndex: 10,
      // show grabby hands
      cursor: 'grabbing',
    }),
  };

  const dragProps = {
    style,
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
      const x = point.x - start.current.x;
      const y = point.y - start.current.y;
      if (offset || Math.hypot(x, y) >= DRAG_DISTANCE) {
        wasDragged.current = true;
        setOffset({ x, y });
      }
    },
    onPointerUp(event: PointerEvent) {
      const isDropped = start.current && offset;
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

  return { dragProps, cancelDrag };
}
