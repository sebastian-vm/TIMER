import { forwardRef, useImperativeHandle, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { PagerHandle } from './Pager';

export type { PagerHandle } from './Pager';

/** Versión web (solo para vista previa): muestra una página a la vez. */
export const Pager = forwardRef<PagerHandle, {
  initialPage: number;
  onPageSelected: (i: number) => void;
  children: ReactNode[];
}>(function Pager({ initialPage, onPageSelected, children }, ref) {
  const [page, setPage] = useState(initialPage);
  useImperativeHandle(ref, () => ({
    setPage: (i) => {
      setPage(i);
      onPageSelected(i);
    },
  }));
  return <View style={{ flex: 1 }}>{children[page]}</View>;
});
