function InlineAlert({ children, id }) {
  if (!children) return null;

  return (
    <div id={id} className="gc-error text-sm leading-5" role="alert">
      {children}
    </div>
  );
}

export default InlineAlert;
