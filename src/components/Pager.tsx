import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react';
import PagerView from 'react-native-pager-view';

export interface PagerHandle {
  setPage(i: number): void;
}

/** Páginas que se cambian deslizando a izquierda y derecha (navegación con gestos). */
export const Pager = forwardRef<PagerHandle, {
  initialPage: number;
  onPageSelected: (i: number) => void;
  children: ReactNode[];
}>(function Pager({ initialPage, onPageSelected, children }, ref) {
  const inner = useRef<PagerView>(null);
  useImperativeHandle(ref, () => ({ setPage: (i) => inner.current?.setPage(i) }));
  return (
    <PagerView
      ref={inner}
      style={{ flex: 1 }}
      initialPage={initialPage}
      onPageSelected={(e) => onPageSelected(e.nativeEvent.position)}
      overdrag
    >
      {children.map((child, i) => (
        <PagerPage key={i}>{child}</PagerPage>
      ))}
    </PagerView>
  );
});

function PagerPage({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
