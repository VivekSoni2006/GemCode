function GemCodeMark({ className = "h-8 w-8 text-primary" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className={className}
      fill="none"
    >
      <path
        d="M5 10 11 4h10l6 6-4 15H9L5 10Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
      <path
        d="M5 10h22M11 4l5 6 5-6M11 10l5 15 5-15"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export default GemCodeMark;
