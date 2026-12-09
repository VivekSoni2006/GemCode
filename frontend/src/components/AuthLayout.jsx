function GemCodeMark() {
  return (
    <div className="flex items-center gap-3">
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="h-8 w-8 text-primary"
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
      <span className="text-lg font-semibold tracking-tight text-foreground">
        GemCode
      </span>
    </div>
  );
}

function WorkspacePreview() {
  const codeLines = [
    [
      { text: "app", className: "auth-code-name" },
      { text: ".", className: "auth-code-punctuation" },
      { text: "use", className: "auth-code-method" },
      { text: "(", className: "auth-code-punctuation" },
      { text: '"/users"', className: "auth-code-string" },
      { text: ", ", className: "auth-code-punctuation" },
      { text: "userRoutes" },
      { text: ");", className: "auth-code-punctuation" },
    ],
    [
      { text: "app", className: "auth-code-name" },
      { text: ".", className: "auth-code-punctuation" },
      { text: "use", className: "auth-code-method" },
      { text: "(", className: "auth-code-punctuation" },
      { text: '"/projects"', className: "auth-code-string" },
      { text: ", ", className: "auth-code-punctuation" },
      { text: "projectRoutes" },
      { text: ");", className: "auth-code-punctuation" },
    ],
    [
      { text: "app", className: "auth-code-name" },
      { text: ".", className: "auth-code-punctuation" },
      { text: "use", className: "auth-code-method" },
      { text: "(", className: "auth-code-punctuation" },
      { text: '"/ai"', className: "auth-code-string" },
      { text: ", ", className: "auth-code-punctuation" },
      { text: "aiRoutes" },
      { text: ");", className: "auth-code-punctuation" },
    ],
  ];

  return (
    <figure
      className="auth-preview"
      aria-labelledby="workspace-preview-caption"
    >
      <figcaption
        id="workspace-preview-caption"
        className="auth-preview__caption"
      >
        <span>Workspace preview</span>
      </figcaption>
      <div
        className="auth-preview__frame"
        role="group"
        aria-label="Illustrative developer workspace"
      >
        <div className="auth-preview__toolbar">
          <span className="auth-preview__project">
            <span className="auth-preview__project-mark" aria-hidden="true">
              G
            </span>
            GemCode <span className="auth-preview__separator">/</span> backend
          </span>
          <span className="auth-preview__runtime">
            <span className="auth-preview__runtime-dot" aria-hidden="true" />
            Running
          </span>
        </div>
        <div className="auth-preview__workspace">
          <div
            className="auth-preview__explorer"
            role="group"
            aria-label="Illustrative file explorer"
          >
            <p className="auth-preview__section-label">Files</p>
            <div className="auth-preview__file">
              <span className="auth-preview__file-kind">JS</span>
              server.js
            </div>
            <div className="auth-preview__file auth-preview__file--active">
              <span className="auth-preview__file-kind">JS</span>
              app.js
            </div>
            <div className="auth-preview__file auth-preview__file--nested">
              <span className="auth-preview__file-kind">JS</span>
              ai.routes.js
            </div>
          </div>
          <div className="auth-preview__editor">
            <div className="auth-preview__tab">
              <span className="auth-preview__file-kind">JS</span>
              app.js
            </div>
            <pre className="auth-preview__code" aria-label="Express.js example">
              <code>
                {codeLines.map((tokens, lineIndex) => (
                  <span className="auth-preview__code-line" key={lineIndex}>
                    <span className="auth-preview__line-number">
                      {lineIndex + 1}
                    </span>
                    <span>
                      {tokens.map((token, tokenIndex) => (
                        <span
                          className={token.className || undefined}
                          key={`${lineIndex}-${tokenIndex}`}
                        >
                          {token.text}
                        </span>
                      ))}
                    </span>
                  </span>
                ))}
              </code>
            </pre>
          </div>
        </div>
        <div className="auth-preview__terminal">
          <div className="auth-preview__terminal-title">Terminal</div>
          <p>
            <span className="auth-preview__terminal-prompt">$</span> node
            server.js
          </p>
          <p className="auth-preview__terminal-success">
            server is running on port 3000
          </p>
        </div>
      </div>
    </figure>
  );
}

function FeatureIcon({ kind }) {
  const iconProps = {
    "aria-hidden": true,
    viewBox: "0 0 20 20",
    className: "auth-feature__icon",
    fill: "none",
  };

  if (kind === "collaboration") {
    return (
      <svg {...iconProps}>
        <circle cx="7" cy="7" r="2.5" />
        <path d="M2.5 16v-1.2A3.8 3.8 0 0 1 6.3 11h1.4a3.8 3.8 0 0 1 3.8 3.8V16" />
        <path d="M12.5 4.8a2.5 2.5 0 0 1 0 4.8M13 11h.7a3.8 3.8 0 0 1 3.8 3.8V16" />
      </svg>
    );
  }

  if (kind === "browser") {
    return (
      <svg {...iconProps}>
        <rect x="2.5" y="3" width="15" height="14" rx="1.5" />
        <path d="M2.5 7h15M6 5h.01M8.5 5h.01" />
        <path d="m9 10 4 2-4 2v-4Z" />
      </svg>
    );
  }

  return (
    <svg {...iconProps}>
      <path d="m7 5-5 5 5 5M13 5l5 5-5 5M11.5 3l-3 14" />
    </svg>
  );
}

function AuthLayout({ children }) {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <a
        href="#auth-form"
        className="sr-only z-50 rounded-control bg-primary px-4 py-3 font-medium text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to account form
      </a>
      <div className="mx-auto grid min-h-screen w-full max-w-[1600px] grid-cols-1 lg:grid-cols-[minmax(0,1.08fr)_minmax(420px,0.92fr)]">
        <aside className="hidden flex-col justify-center gap-10 border-r border-border px-12 py-10 lg:flex xl:px-20 xl:py-12">
          <GemCodeMark />
          <div className="auth-brand">
            <div className="max-w-xl">
              <p className="text-3xl font-semibold leading-tight tracking-[-0.025em] text-foreground xl:text-4xl">
                Code together. Run it here.
              </p>
              <p className="mt-4 max-w-lg text-base leading-7 text-muted">
                Generate backend code from a prompt, collaborate with your team,
                and run projects in a browser workspace.
              </p>
            </div>
            <WorkspacePreview />
            <ul className="auth-features" aria-label="GemCode capabilities">
              <li className="auth-feature">
                <FeatureIcon kind="ai" />
                <span>AI code generation</span>
              </li>
              <li className="auth-feature">
                <FeatureIcon kind="collaboration" />
                <span>Real-time collaboration</span>
              </li>
              <li className="auth-feature">
                <FeatureIcon kind="browser" />
                <span>Browser-based execution</span>
              </li>
            </ul>
          </div>
        </aside>

        <section
          aria-label="Account form"
          className="flex min-h-screen flex-col bg-surface px-5 py-8 sm:px-8 lg:justify-center lg:px-12 lg:py-12"
        >
          <div className="mb-12 lg:hidden">
            <GemCodeMark />
          </div>
          <div
            id="auth-form"
            className="mx-auto w-full max-w-[26rem]"
            tabIndex={-1}
          >
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}

export default AuthLayout;
