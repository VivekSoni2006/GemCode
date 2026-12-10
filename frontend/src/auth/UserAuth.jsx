import { Navigate } from "react-router-dom";
import { useUser } from "../context/user-context";
import Button from "../components/ui/Button";
import InlineAlert from "../components/ui/InlineAlert";

function UserAuth({ children }) {
  const { user, isAuthLoading, authError, refreshUser } = useUser();

  if (isAuthLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        Restoring your session…
      </div>
    );
  }

  if (authError) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4">
        <InlineAlert>{authError}</InlineAlert>
        <Button
          type="button"
          className="cursor-pointer"
          onClick={() => void refreshUser()}
          isLoading={isAuthLoading}
          loadingLabel="Checking session..."
        >
          Try again
        </Button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default UserAuth;
