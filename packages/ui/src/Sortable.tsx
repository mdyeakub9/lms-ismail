import { useState, type DragEvent, type ReactNode } from "react";
import { IconButton } from "./Button.js";
import { Icon } from "./Icon.js";
import { moveItem } from "./order.js";

/** What a row shows to move it: the drag handle and the up/down buttons. Null while the order is locked. */
export interface MoveControls {
  handle: ReactNode;
  buttons: ReactNode;
}

/**
 * A list whose order can be changed by drag-and-drop or, for keyboard users,
 * with up/down buttons (REQ-INS-011, REQ-ADM-090). `onReorder` gets the complete new list
 * of IDs, which is what the API expects.
 */
export function Sortable<T extends { id: string }>({
  items,
  labels,
  disabled,
  onReorder,
  className,
  children,
}: {
  items: readonly T[];
  labels: { drag: string; up: string; down: string };
  disabled: boolean;
  onReorder: (ids: string[]) => void;
  className?: string;
  children: (item: T, controls: MoveControls | null) => ReactNode;
}) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  // An item can be dragged only by its handle, so text inside it can still be selected and edited.
  const [armed, setArmed] = useState<number | null>(null);

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    onReorder(moveItem(items, from, to).map((item) => item.id));
  };

  // Lists can be nested (lessons inside sections): each list handles only its
  // own drags and stops the event from reaching the outer list.
  const own = (event: DragEvent) => {
    if (dragging === null) return false;
    event.stopPropagation();
    return true;
  };

  return (
    <ol className={className}>
      {items.map((item, index) => {
        const controls = disabled ? null : {
          handle: (
            <span
              className="drag-handle"
              title={labels.drag}
              aria-hidden="true"
              onPointerDown={() => setArmed(index)}
              onPointerUp={() => setArmed(null)}
            >
              <Icon name="grip" />
            </span>
          ),
          buttons: (
            <>
              <IconButton icon="up" label={labels.up} disabled={index === 0} onClick={() => reorder(index, index - 1)} />
              <IconButton icon="down" label={labels.down} disabled={index === items.length - 1} onClick={() => reorder(index, index + 1)} />
            </>
          ),
        };
        return (
          <li
            key={item.id}
            className={[dragging === index ? "dragging" : "", over === index && dragging !== index ? "drop-target" : ""].join(" ").trim() || undefined}
            draggable={!disabled && armed === index}
            onDragStart={(event) => {
              event.stopPropagation();
              if (armed !== index) return event.preventDefault();
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", item.id);
              setDragging(index);
            }}
            onDragOver={(event) => {
              if (!own(event)) return;
              event.preventDefault();
              setOver(index);
            }}
            onDrop={(event) => {
              if (!own(event)) return;
              event.preventDefault();
              if (dragging !== null) reorder(dragging, index);
              setDragging(null);
              setOver(null);
            }}
            onDragEnd={(event) => {
              event.stopPropagation();
              setArmed(null);
              setDragging(null);
              setOver(null);
            }}
          >
            {children(item, controls)}
          </li>
        );
      })}
    </ol>
  );
}
