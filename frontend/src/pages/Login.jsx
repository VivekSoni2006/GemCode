import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "../config/axios";
import { useState } from "react";
import AuthLayout from "../components/AuthLayout";
import Button from "../components/ui/Button";
import InlineAlert from "../components/ui/InlineAlert";
import TextField from "../components/ui/TextField";
import { getAuthErrorMessage } from "../auth/authErrors";
import { useUser } from "../context/user-context";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const location = useLocation();
  const [error, setError] = useState(location.state?.logoutWarning || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { setUser } = useUser();
  const navigate = useNavigate();

  async function submitHandler(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      const response = await axios.post("/users/login", {
        email,
        password,
      });

      localStorage.setItem("token", response.data.token);
      setUser(response.data.user);
      navigate("/");
    } catch (requestError) {
      setError(getAuthErrorMessage(requestError, "sign in"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div>
        <h1
          id="login-title"
          className="text-2xl font-semibold tracking-tight text-foreground"
        >
          Sign in to GemCode
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Use your account to return to your projects.
        </p>

        <form
          className="mt-8 space-y-5"
          onSubmit={submitHandler}
          aria-labelledby="login-title"
        >
          <InlineAlert id="login-error">{error}</InlineAlert>
          <TextField
            id="email"
            name="email"
            label="Email address"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            autoComplete="username"
            placeholder="you@example.com"
            required
          />
          <TextField
            id="password"
            name="password"
            label="Password"
            type="password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setError("");
            }}
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            minLength={6}
          />
          <Button
            className="w-full"
            type="submit"
            isLoading={isSubmitting}
            loadingLabel="Signing in..."
          >
            Sign in
          </Button>
        </form>

        <p className="mt-7 text-sm text-muted">
          New to GemCode?{" "}
          <Link
            to="/register"
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm"
          >
            Create an account
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default Login;