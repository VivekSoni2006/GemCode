import { useState } from "react";

function TextField({
  autoComplete,
  className = "",
  error,
  hint,
  hintClassName = "text-sm leading-5",
  id,
  label,
  labelClassName = "text-sm",
  name,
  onChange,
  placeholder,
  required = false,
  type = "text",
  value,
  ...props
}) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const isPassword = type === "password";
  const describedBy = [
    hint ? `${id}-hint` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className={`block ${labelClassName} font-medium text-foreground`}
      >
        {label}
        {required && (
          <span className="ml-1 text-muted" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <div className="relative">
        <input
          {...props}
          id={id}
          name={name}
          type={isPassword && isPasswordVisible ? "text" : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          required={required}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`gc-field ${isPassword ? "pr-16" : ""} ${className}`}
        />
        {isPassword && (
          <button
            type="button"
            className="absolute inset-y-0 right-1 my-auto min-h-11 rounded-control px-2 text-xs font-medium text-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            aria-label={`${isPasswordVisible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-pressed={isPasswordVisible}
            onClick={() => setIsPasswordVisible((visible) => !visible)}
          >
            {isPasswordVisible ? "Hide" : "Show"}
          </button>
        )}
      </div>
      {hint && (
        <p id={`${id}-hint`} className={`${hintClassName} text-muted`}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm leading-5 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export default TextField;
