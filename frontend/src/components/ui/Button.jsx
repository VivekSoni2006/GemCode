const variants = {
  primary:
    "bg-primary text-background hover:brightness-110",
  secondary:
    "border border-border bg-surface text-foreground hover:bg-elevated",
  quiet:
    "text-muted hover:bg-elevated hover:text-foreground",
  danger:
    "bg-danger text-background hover:brightness-110",
};

function Button({
  children,
  className = "",
  disabled = false,
  isLoading = false,
  loadingLabel,
  type = "button",
  variant = "primary",
  ...props
}) {
  const variantClass = variants[variant] || variants.primary;

  return (
    <button
      {...props}
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={[
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium transition-[background-color,color,filter] duration-150",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
        "disabled:cursor-not-allowed disabled:opacity-55",
        variantClass,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {isLoading && <span className="gc-spinner" aria-hidden="true" />}
      {isLoading ? loadingLabel || "Working..." : children}
    </button>
  );
}

export default Button;
