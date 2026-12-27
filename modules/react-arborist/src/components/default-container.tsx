import { FixedSizeList, VariableSizeList } from "react-window";
import { useDataUpdates, useTreeApi } from "../context.js";
import { ListOuterElement } from "./list-outer-element.js";
import { ListInnerElement } from "./list-inner-element.js";
import { RowContainer } from "./row-container.js";
import { handleTreeKeyDown } from "./handle-tree-key-down.js";
import { useTreeHeight } from "../hooks/use-tree-height.js";

export function DefaultContainer() {
  useDataUpdates();
  const tree = useTreeApi();
  /* The element carries the height prop as CSS; the list inside it gets the
     pixel height that resolves to (tree.height). */
  const { ref, plan } = useTreeHeight(tree.layout);
  return (
    <div
      ref={ref}
      role="tree"
      aria-label={tree.props["aria-label"]}
      aria-labelledby={tree.props["aria-labelledby"]}
      aria-multiselectable={!tree.props.disableMultiSelection || undefined}
      style={{
        height: plan.cssHeight,
        maxHeight: plan.cssMaxHeight,
        width: tree.width,
        minHeight: 0,
        minWidth: 0,
      }}
      onContextMenu={tree.props.onContextMenu}
      onClick={tree.props.onClick}
      tabIndex={0}
      onFocus={(e) => {
        /* React also bubbles focus events from portals (a row's context menu,
           say). Focus there is outside the tree (#249). */
        if (!e.currentTarget.contains(e.target)) return;
        if (!e.currentTarget.contains(e.relatedTarget)) {
          tree.onFocus();
        } else if (e.target === e.currentTarget) {
          /* Clicking empty space moves DOM focus from the row to the container.
             The focused node hasn't changed, so its row won't take focus back
             by itself (#233). */
          tree.focusedRowEl?.current?.focus({ preventScroll: true });
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          tree.onBlur();
        }
      }}
      onKeyDown={(e) => handleTreeKeyDown(e, tree)}
    >
      <List />
    </div>
  );
}

/**
 * Fixed-height trees (numeric rowHeight) render a FixedSizeList, preserving the
 * original O(1) layout and avoiding VariableSizeList's measurement cache. Only
 * the function form, which needs per-row heights, uses VariableSizeList.
 */
function List() {
  const tree = useTreeApi();
  const commonProps = {
    className: tree.props.className,
    outerRef: tree.listEl,
    itemCount: tree.visibleNodes.length,
    height: tree.height,
    width: tree.width,
    overscanCount: tree.overscanCount,
    itemKey: (index: number) => tree.visibleNodes[index]?.id || index,
    outerElementType: tree.props.outerElementType ?? ListOuterElement,
    innerElementType: tree.props.innerElementType ?? ListInnerElement,
    onScroll: tree.props.onScroll,
    onItemsRendered: tree.onItemsRendered.bind(tree),
  };

  if (typeof tree.props.rowHeight === "function") {
    return (
      // @ts-ignore
      <VariableSizeList {...commonProps} itemSize={tree.rowHeightAt} ref={tree.list}>
        {RowContainer}
      </VariableSizeList>
    );
  }

  return (
    // @ts-ignore
    <FixedSizeList {...commonProps} itemSize={tree.rowHeight} ref={tree.list}>
      {RowContainer}
    </FixedSizeList>
  );
}
