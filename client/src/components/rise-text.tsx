/** A title whose words rise into place one after another. Stays normal text for screen readers. */
export function RiseText({ children }: { children: string }) {
  return children.split(' ').map((word, i) => (
    <span key={i}>
      {i > 0 && ' '}
      <span className="rise">
        <span style={{ '--i': i } as React.CSSProperties}>{word}</span>
      </span>
    </span>
  ));
}
