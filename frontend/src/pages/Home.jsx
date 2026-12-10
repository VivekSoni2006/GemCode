import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import GemCodeMark from "../components/GemCodeMark";
import Button from "../components/ui/Button";
import InlineAlert from "../components/ui/InlineAlert";
import TextField from "../components/ui/TextField";
import { useUser } from "../context/user-context";
import axios from "../config/axios";

function ProjectDialog({
  children,
  description,
  icon,
  iconTone = "primary",
  isBusy = false,
  onClose,
  title,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleClose = () => onClose();
    dialog.addEventListener("close", handleClose);
    dialog.showModal();
    dialog.querySelector("[data-dialog-initial-focus]")?.focus();

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (dialog.open) dialog.close();
    };
  }, [onClose]);

  const requestClose = () => {
    if (!isBusy) dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="gc-dialog m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] max-w-[28rem] overflow-y-auto rounded-panel border border-border bg-surface p-0 text-foreground shadow-none"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div className="relative p-6">
        <Button
          type="button"
          variant="quiet"
          className="absolute right-4 top-4 h-9 w-9 !min-h-0 shrink-0 p-0 text-muted"
          aria-label={`Close ${title.toLowerCase()} dialog`}
          title={`Close ${title.toLowerCase()} dialog`}
          disabled={isBusy}
          onClick={requestClose}
        >
          <i className="ri-close-line text-xl" aria-hidden="true" />
        </Button>
        <div
          className={`grid h-12 w-12 place-items-center rounded-lg ${
            iconTone === "danger"
              ? "bg-danger/10 text-danger"
              : "bg-primary/10 text-primary"
          }`}
          aria-hidden="true"
        >
          <i className={`${icon} text-2xl`} />
        </div>
        <h2
          id={titleId}
          className="mt-3 text-xl font-semibold leading-7 tracking-tight text-foreground"
        >
          {title}
        </h2>
        {description && (
          <p
            id={descriptionId}
            className="mt-1 text-sm leading-5 text-muted"
          >
            {description}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}

function FolderCodeIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className="h-7 w-7 text-primary"
      fill="none"
    >
      <path
        d="M3.5 9.5h9l2.5 3H28v13H3.5v-16Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="m13.5 17-3 3 3 3m5-6 3 3-3 3m-.5-7-2 8"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  );
}

function getCollaboratorCount(project) {
  return Array.isArray(project?.users) ? project.users.length : 0;
}

function ProjectActionsMenu({ onDelete, project }) {
  const [isOpen, setIsOpen] = useState(false);
  const menuId = useId();
  const menuRef = useRef(null);
  const menuItemRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsidePointer = (event) => {
      if (!menuRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeOnKeyboard = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "Tab") {
        setIsOpen(false);
      }
    };

    menuItemRef.current?.focus();
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnKeyboard);

    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnKeyboard);
    };
  }, [isOpen]);

  return (
    <div ref={menuRef} className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="quiet"
        className="h-11 w-11 min-h-11 shrink-0 cursor-pointer p-0 text-muted"
        aria-label={`More actions for ${project.name}`}
        title={`More actions for ${project.name}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((open) => !open)}
      >
        <i className="ri-more-2-fill text-lg" aria-hidden="true" />
      </Button>
      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={`Actions for ${project.name}`}
          className="absolute right-0 top-full z-30 mt-2 min-w-44 rounded-control border border-border bg-surface p-1"
        >
          <button
            ref={menuItemRef}
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-sm text-danger hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            onClick={() => {
              setIsOpen(false);
              onDelete(project);
            }}
          >
            <i className="ri-delete-bin-line" aria-hidden="true" />
            Delete project
          </button>
        </div>
      )}
    </div>
  );
}

function ProjectRow({ onDelete, project }) {
  const collaboratorCount = getCollaboratorCount(project);

  return (
    <li>
      <article className="grid min-h-[76px] grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-panel border border-border bg-surface px-3 py-2 transition-colors hover:border-primary/40 sm:grid-cols-[minmax(0,1fr)_auto_auto_1px_44px] sm:gap-4 sm:px-4 lg:px-5">
        <Link
          to={`/project/${project._id}`}
          state={{ project }}
          className="group flex min-w-0 cursor-pointer items-center gap-3 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary/10 sm:h-12 sm:w-12">
            <FolderCodeIcon />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold leading-5 text-foreground group-hover:text-primary sm:text-base">
              {project.name}
            </span>
            <span className="mt-0.5 block truncate text-[13px] leading-5 text-muted">
              Development workspace
            </span>
          </span>
        </Link>
        <span
          role="img"
          className="flex min-w-10 items-center justify-end gap-1.5 text-sm text-muted sm:min-w-0 sm:justify-start sm:gap-2 sm:text-sm"
          aria-label={`${collaboratorCount} ${
            collaboratorCount === 1 ? "collaborator" : "collaborators"
          }`}
        >
          <i className="ri-group-line text-base" aria-hidden="true" />
          <span aria-hidden="true">{collaboratorCount}</span>
        </span>
        <ProjectActionsMenu onDelete={onDelete} project={project} />
        <span
          aria-hidden="true"
          className="hidden h-9 border-l border-border sm:block"
        />
        <Link
          to={`/project/${project._id}`}
          state={{ project }}
          aria-label={`Open ${project.name}`}
          title={`Open ${project.name}`}
          className="hidden h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
        >
          <i className="ri-arrow-right-line text-xl" aria-hidden="true" />
        </Link>
      </article>
    </li>
  );
}

function ProjectListSkeleton() {
  return (
    <div aria-busy="true" className="space-y-3">
      <p className="sr-only" role="status">
        Loading projects
      </p>
      <ul className="space-y-3" aria-hidden="true">
        {[1, 2, 3].map((row) => (
          <li
            key={row}
            className="flex min-h-[76px] animate-pulse items-center gap-4 rounded-panel border border-border bg-surface px-4 py-2"
          >
            <span className="h-12 w-12 rounded-lg bg-elevated" />
            <span className="space-y-2">
              <span className="block h-5 w-40 max-w-[55vw] rounded bg-elevated" />
              <span className="block h-4 w-52 max-w-[65vw] rounded bg-elevated" />
            </span>
            <span className="ml-auto h-5 w-12 rounded bg-elevated" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Home() {
  const { user, setUser } = useUser();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("default");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const visibleProjects = useMemo(() => {
    const query = projectSearch.trim().toLowerCase();
    const matches = projects.filter((project) =>
      !query ||
      project.name?.toLowerCase().includes(query),
    );
    if (sortOrder === "name-asc") {
      return [...matches].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortOrder === "name-desc") {
      return [...matches].sort((a, b) => b.name.localeCompare(a.name));
    }
    if (sortOrder === "collaborators") {
      return [...matches].sort(
        (a, b) => getCollaboratorCount(b) - getCollaboratorCount(a),
      );
    }
    return matches;
  }, [projectSearch, projects, sortOrder]);

  const fetchProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    setProjectsError("");

    try {
      const response = await axios.get("/projects/all");
      const nextProjects = response?.data?.projects;
      if (!Array.isArray(nextProjects)) {
        throw new Error("The project list response was invalid.");
      }

      setProjects(nextProjects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      setProjects([]);
      setProjectsError(
        "Couldn't load your projects. Check your connection and try again.",
      );
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    void fetchProjects();
  }, [fetchProjects]);

  const closeCreateDialog = useCallback(() => {
    setIsCreateDialogOpen(false);
  }, []);

  const closeDeleteDialog = useCallback(() => {
    setProjectToDelete(null);
    setDeleteError("");
  }, []);

  const openCreateDialog = () => {
    setProjectName("");
    setCreateError("");
    setIsCreateDialogOpen(true);
  };

  const handleCreateProject = async (event) => {
    event.preventDefault();
    setCreateError("");
    setIsCreating(true);

    try {
      await axios.post("/projects/create", { name: projectName });
      setIsCreateDialogOpen(false);
      setProjectName("");
      await fetchProjects();
    } catch (error) {
      console.error("Error creating project:", error);
      setCreateError(
        "Couldn't create the project. Try a different name or retry.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const openDeleteDialog = (project) => {
    setDeleteError("");
    setProjectToDelete(project);
  };

  const handleDeleteProject = async () => {
    if (!projectToDelete?._id) {
      setDeleteError("The selected project is unavailable. Close this dialog and try again.");
      return;
    }

    setDeleteError("");
    setIsDeleting(true);

    try {
      await axios.delete("/projects/delete", {
        data: { projectId: projectToDelete._id },
      });
      setProjectToDelete(null);
      await fetchProjects();
    } catch (error) {
      console.error("Error deleting project:", error);
      setDeleteError("Couldn't delete this project. Try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    let logoutWarning = "";

    try {
      await axios.get("/users/logout");
    } catch (error) {
      console.error("Could not revoke the current session.", error);
      if (error.response?.status !== 401) {
        logoutWarning =
          "You are signed out on this device, but the server could not revoke the session.";
      }
    } finally {
      localStorage.removeItem("token");
      setUser(null);
      navigate("/login", {
        replace: true,
        state: logoutWarning ? { logoutWarning } : undefined,
      });
    }
  };

  const userInitials =
    user?.name
      ?.trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "GC";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-control bg-primary px-4 py-3 font-medium text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to projects
      </a>
      <header className="border-b border-border bg-surface">
        <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:px-8 lg:px-12">
          <div className="flex min-w-0 items-center">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight text-foreground sm:gap-3 sm:text-xl"
              aria-label="GemCode home"
            >
              <GemCodeMark className="h-6 w-6 text-primary" />
              <span>GemCode</span>
            </Link>
            <nav
              aria-label="Primary navigation"
              className="ml-4 flex h-8 items-center gap-2 border-l border-border pl-4 sm:ml-6 sm:gap-4 sm:pl-5"
            >
              <Link
                to="/"
                aria-current="page"
                className="inline-flex items-center gap-2.5 text-sm font-medium text-foreground sm:text-base"
              >
                <span className="text-muted" aria-hidden="true">
                  /
                </span>
                Projects
              </Link>
            </nav>
          </div>
          <details className="gc-account-menu relative shrink-0">
            <summary
              aria-label="Account menu"
              title="Account menu"
              className="flex cursor-pointer items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/20 text-sm font-semibold text-foreground">
                {userInitials}
              </span>
              <i
                className="ri-arrow-down-s-line text-lg text-muted"
                aria-hidden="true"
              />
            </summary>
            <div className="absolute right-0 top-full z-30 mt-3 w-56 rounded-panel border border-border bg-surface p-3">
              {user?.name && (
                <p className="mb-3 truncate px-2 text-sm text-muted">
                  {user.name}
                </p>
              )}
              <Button
                type="button"
                variant="secondary"
                className="w-full cursor-pointer justify-start"
                onClick={handleLogout}
              >
                <i className="ri-logout-box-r-line" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </details>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto min-h-[calc(100dvh_-_3.5rem)] w-full max-w-[1180px] px-4 pb-12 pt-7 sm:px-8 sm:pt-8 lg:px-0"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl font-semibold leading-9 tracking-tight text-foreground">
              Projects
            </h1>
            <p className="mt-1.5 max-w-prose text-sm leading-5 text-muted">
              Manage your collaborative workspaces.
            </p>
          </div>
          <Button
            type="button"
            className="h-10 !min-h-0 shrink-0 cursor-pointer gap-2 rounded-lg px-4 text-sm font-semibold"
            onClick={openCreateDialog}
          >
            <i className="ri-add-line text-lg" aria-hidden="true" />
            New project
          </Button>
        </div>

        <section className="mt-7" aria-label="All projects">
          <div className="flex items-center gap-3">
            <label className="relative block min-w-0 flex-1">
              <span className="sr-only">Search projects</span>
              <i
                className="ri-search-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={projectSearch}
                onChange={(event) => setProjectSearch(event.target.value)}
                placeholder="Search projects..."
                className="gc-field h-11 min-h-11 rounded-lg border-border bg-elevated/50 pl-11 pr-3 text-sm"
                disabled={isLoadingProjects || Boolean(projectsError)}
              />
            </label>
            <label className="relative block h-11 w-11 shrink-0">
              <span className="sr-only">Sort projects</span>
              <i
                className="ri-equalizer-2-line pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-xl text-muted"
                aria-hidden="true"
              />
              <select
                aria-label="Sort projects"
                title="Sort projects"
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
                disabled={isLoadingProjects || Boolean(projectsError)}
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-lg border border-border bg-surface text-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-55"
              >
                <option className="bg-surface text-foreground" value="default">
                  Default order
                </option>
                <option className="bg-surface text-foreground" value="name-asc">
                  Name A to Z
                </option>
                <option className="bg-surface text-foreground" value="name-desc">
                  Name Z to A
                </option>
                <option
                  className="bg-surface text-foreground"
                  value="collaborators"
                >
                  Most collaborators
                </option>
              </select>
            </label>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              All projects
            </h2>
            {!isLoadingProjects && !projectsError && (
              <span               className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted">
                {projects.length}{" "}
                {projects.length === 1 ? "workspace" : "workspaces"}
              </span>
            )}
          </div>

          {isLoadingProjects ? (
            <div className="mt-5">
              <ProjectListSkeleton />
            </div>
          ) : projectsError ? (
            <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <InlineAlert>{projectsError}</InlineAlert>
              <Button
                type="button"
                variant="secondary"
                className="cursor-pointer"
                onClick={() => void fetchProjects()}
              >
                Try again
              </Button>
            </div>
          ) : projects.length > 0 && visibleProjects.length > 0 ? (
            <ul className="mt-5 space-y-2.5">
              {visibleProjects.map((project) => (
                <ProjectRow
                  key={project._id}
                  project={project}
                  onDelete={openDeleteDialog}
                />
              ))}
            </ul>
          ) : projects.length > 0 ? (
            <div className="mt-5 flex flex-col items-center border-y border-border py-12 text-center">
              <i
                className="ri-search-line text-2xl text-muted"
                aria-hidden="true"
              />
              <h3 className="mt-3 text-base font-medium text-foreground">
                No matching projects
              </h3>
              <p className="mt-1 text-sm text-muted">
                Try a different name or clear your search.
              </p>
              <Button
                type="button"
                variant="quiet"
                className="mt-3 cursor-pointer"
                onClick={() => setProjectSearch("")}
              >
                Clear search
              </Button>
            </div>
          ) : (
            <div className="mt-5 flex flex-col items-center border-y border-border py-14 text-center sm:py-16">
              <i
                className="ri-folder-add-line text-3xl text-primary"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                No projects yet
              </h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-muted">
                Create your first project to start a shared workspace.
              </p>
              <Button
                type="button"
                className="mt-6 cursor-pointer"
                onClick={openCreateDialog}
              >
                <i className="ri-add-line" aria-hidden="true" />
                Create your first project
              </Button>
            </div>
          )}
        </section>
      </main>

      {isCreateDialogOpen && (
        <ProjectDialog
          title="Create a project"
          description="Start a new collaborative development workspace."
          icon="ri-folder-add-line"
          isBusy={isCreating}
          onClose={closeCreateDialog}
        >
          <form className="mt-5 space-y-4" onSubmit={handleCreateProject}>
            <TextField
              id="new-project-name"
              name="name"
              label="Project name"
              labelClassName="text-sm"
              hintClassName="text-[13px] leading-5"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder="e.g. team-dashboard"
              hint="Choose a unique name for your project."
              className="h-10 min-h-10 rounded-lg border-border bg-elevated/50 px-3 text-sm"
              data-dialog-initial-focus="true"
              required
            />
            {createError && <InlineAlert>{createError}</InlineAlert>}
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                className="h-10 !min-h-0 cursor-pointer px-4 text-sm"
                disabled={isCreating}
                onClick={() => {
                  setIsCreateDialogOpen(false);
                  setCreateError("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-10 !min-h-0 cursor-pointer px-4 text-sm"
                isLoading={isCreating}
                loadingLabel="Creating project..."
              >
                Create project
              </Button>
            </div>
          </form>
        </ProjectDialog>
      )}

      {projectToDelete && (
        <ProjectDialog
          title="Delete project"
          description={
            <>
              Delete{" "}
              <span className="font-medium text-foreground">
                {projectToDelete.name}
              </span>
              ? This action cannot be undone.
            </>
          }
          icon="ri-delete-bin-line"
          iconTone="danger"
          isBusy={isDeleting}
          onClose={closeDeleteDialog}
        >
          <div className="mt-5 space-y-4">
            {deleteError && <InlineAlert>{deleteError}</InlineAlert>}
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                className="h-10 !min-h-0 cursor-pointer px-4 text-sm"
                disabled={isDeleting}
                data-dialog-initial-focus="true"
                onClick={closeDeleteDialog}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                className="h-10 !min-h-0 cursor-pointer px-4 text-sm"
                isLoading={isDeleting}
                loadingLabel="Deleting project..."
                onClick={handleDeleteProject}
              >
                Delete project
              </Button>
            </div>
          </div>
        </ProjectDialog>
      )}
    </div>
  );
}

export default Home;
