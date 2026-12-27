import { createRef } from "react";
import { act, render } from "@testing-library/react";
import { FixedSizeList, VariableSizeList } from "react-window";
import { RowContainer } from "./row-container.js";
import { Tree } from "./tree.js";
import { TreeApi } from "../interfaces/tree-api.js";
import type { TreeProps } from "../types/tree-props.js";

// react-window's types resolve their own copy of @types/react.
const FixedList = FixedSizeList as any;
const VariableList = VariableSizeList as any;

type Datum = { id: string; name: string };

const data: Datum[] = Array.from({ length: 20 }, (_, i) => ({ id: String(i), name: `n${i}` }));

/* #81: with the padding props, selecting a row scrolled the list as if the row
   sat paddingTop higher than it is drawn. A 100px tree of 20px rows, 30px of
   top padding, scrolled to 50: row i is drawn at [30 + 20i, 50 + 20i). */
async function scrollAfterSelecting(id: string) {
  const ref = createRef<TreeApi<Datum> | undefined>();
  render(<Tree ref={ref} data={data} width={200} height={100} rowHeight={20} paddingTop={30} />);
  const tree = ref.current!;
  await act(async () => {
    tree.scrollToOffset(50);
  });
  await act(async () => {
    tree.select(id);
  });
  return tree.scrollOffset;
}

test("selecting a fully visible row near the top doesn't jump the scroll", async () => {
  expect(await scrollAfterSelecting("1")).toBe(50);
});

test("selecting a row just below the viewport scrolls it into view", async () => {
  expect(await scrollAfterSelecting("6")).toBe(70);
});

/* 40 rows of 20px in a 100px tree, unless a test says otherwise. */
const many: Datum[] = Array.from({ length: 40 }, (_, i) => ({ id: String(i), name: `n${i}` }));

function renderTree(props: Partial<TreeProps<Datum>>) {
  const ref = createRef<TreeApi<Datum> | undefined>();
  render(<Tree ref={ref} data={many} width={200} height={100} rowHeight={20} {...props} />);
  const tree = ref.current!;
  return {
    tree,
    scrollToOffset: (offset: number) => act(async () => tree.scrollToOffset(offset)),
    scrollTo: (id: string, align?: "start" | "auto") =>
      act(async () => {
        await tree.scrollTo(id, align);
      }),
    focus: (id: string) => act(async () => tree.focus(id)),
    /* Presses until focus stops moving, and returns every row it landed on. */
    page: async (method: "pageUp" | "pageDown") => {
      const visited: number[] = [];
      for (let i = 0; i < 50; i++) {
        const before = tree.focusedNode?.id;
        await act(async () => tree[method]());
        if (tree.focusedNode?.id === before) break;
        visited.push(tree.focusedNode!.rowIndex!);
      }
      return visited;
    },
  };
}

const isMounted = (id: string) =>
  Array.from(document.querySelectorAll('[role="treeitem"]')).some((row) =>
    row.textContent?.endsWith(` n${id}`),
  );

describe("rows scrolled to under a large top padding are mounted", () => {
  test.each([
    ["fixed row heights", 20],
    ["variable row heights", () => 20],
  ])("%s", async (_, rowHeight) => {
    const { tree, scrollToOffset, scrollTo, focus } = renderTree({ rowHeight, paddingTop: 60 });
    await scrollToOffset(600);
    await scrollTo("10", "start");
    expect(tree.scrollOffset).toBe(260);
    expect(isMounted("10")).toBe(true);
    await focus("9");
    expect(document.activeElement?.textContent).toMatch(/ n9$/);
  });

  test("the first row, when the padding is taller than the viewport", async () => {
    const { tree, scrollToOffset, scrollTo } = renderTree({ paddingTop: 200 });
    await scrollToOffset(600);
    await scrollTo("0");
    expect(tree.scrollOffset).toBe(120);
    expect(isMounted("0")).toBe(true);
  });
});

describe("PageUp and PageDown move by a page of rows whatever the padding", () => {
  test.each([
    ["no padding", {}],
    ["paddingTop 60", { paddingTop: 60 }],
    ["paddingTop 80", { paddingTop: 80 }],
    ["padding taller than the viewport", { padding: 200 }],
    ["paddingBottom 90", { paddingBottom: 90 }],
    ["variable row heights", { paddingTop: 80, rowHeight: () => 20 }],
  ])("%s", async (_, props) => {
    const { focus, page } = renderTree(props);
    await focus("0");
    const down = await page("pageDown");
    expect(down[down.length - 1]).toBe(39);
    // The first press may only reach the edge of the visible rows.
    expect(down.length).toBeLessThanOrEqual(11);
    const up = await page("pageUp");
    expect(up[up.length - 1]).toBe(0);
    expect(up.length).toBeLessThanOrEqual(11);
  });
});

describe("a custom container's own list decides where rows are", () => {
  test("FixedSizeList with a different itemSize", async () => {
    const { tree, scrollTo } = renderTree({
      renderContainer: ({ tree }) => (
        <FixedList
          ref={tree.list}
          outerRef={tree.listEl}
          itemCount={tree.visibleNodes.length}
          itemSize={40}
          height={200}
          width={200}
        >
          {RowContainer}
        </FixedList>
      ),
    });
    await scrollTo("30", "start");
    expect(tree.scrollOffset).toBe(1200);
  });

  test("VariableSizeList with a different itemSize", async () => {
    const itemSize = (index: number) => (index % 2 ? 50 : 30);
    const { tree, scrollTo } = renderTree({
      renderContainer: ({ tree }) => (
        <VariableList
          ref={tree.list}
          outerRef={tree.listEl}
          itemCount={tree.visibleNodes.length}
          itemSize={itemSize}
          height={200}
          width={200}
        >
          {RowContainer}
        </VariableList>
      ),
    });
    await scrollTo("20", "start");
    expect(tree.scrollOffset).toBe(800);
  });

  test("a horizontal scrollbar is measured without tree.listEl", async () => {
    const outerRef = createRef<HTMLDivElement>();
    const { scrollTo } = renderTree({
      renderContainer: ({ tree }) => (
        <FixedList
          ref={tree.list}
          outerRef={outerRef}
          itemCount={tree.visibleNodes.length}
          itemSize={20}
          height={100}
          width={200}
        >
          {RowContainer}
        </FixedList>
      ),
    });
    // Rows overflow sideways, and a 15px scrollbar covers the bottom.
    const size = (key: string, value: number) =>
      Object.defineProperty(outerRef.current!, key, { value });
    size("scrollWidth", 400);
    size("clientWidth", 200);
    size("clientHeight", 85);
    await scrollTo("20", "auto");
    expect(outerRef.current!.scrollTop).toBe(420 - 85);
  });
});
