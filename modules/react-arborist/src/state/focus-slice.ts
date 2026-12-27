/* Types */

export type FocusState = { id: string | null; treeFocused: boolean };

export const initialFocusState = (): FocusState => ({ id: null, treeFocused: false });

/* Actions */

export function focus(id: string | null) {
  return { type: "FOCUS" as const, id };
}

export function treeBlur() {
  return { type: "TREE_BLUR" } as const;
}

/* Reducer */

export function reducer(
  state: FocusState = initialFocusState(),
  action: ReturnType<typeof focus> | ReturnType<typeof treeBlur>,
) {
  if (action.type === "FOCUS") {
    return { ...state, id: action.id, treeFocused: true };
  } else if (action.type === "TREE_BLUR") {
    /* Keep the same reference when already blurred, so rows don't re-render. */
    return state.treeFocused ? { ...state, treeFocused: false } : state;
  } else {
    return state;
  }
}
