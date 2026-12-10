import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "../config/axios";
import AuthLayout from "../components/AuthLayout";
import Button from "../components/ui/Button";
import InlineAlert from "../components/ui/InlineAlert";
import TextField from "../components/ui/TextField";
import { getAuthErrorMessage } from "../auth/authErrors";
import { useUser } from "../context/user-context";

const Register = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const { setUser } = useUser();

  async function submitHandler(event) {
    event.preventDefault();
    if (isSubmitting) return;

    setError("");
    setIsSubmitting(true);

    try {
      const response = await axios.post("/users/register", {
        name,
        email,
        password,
      });

      localStorage.setItem("token", response.data.token);
      setUser(response.data.user);
      navigate("/");
    } catch (requestError) {
      setError(getAuthErrorMessage(requestError, "create your account"));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <div>
        <h1
          id="register-title"
          className="text-2xl font-semibold tracking-tight text-foreground"
        >
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Start a shared coding workspace with GemCode.
        </p>

        <form
          className="mt-8 space-y-5"
          onSubmit={submitHandler}
          aria-labelledby="register-title"
        >
          <InlineAlert id="register-error">{error}</InlineAlert>
          <TextField
            id="name"
            name="name"
            label="Full name"
            type="text"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            autoComplete="name"
            placeholder="Your name"
            required
          />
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
            autoComplete="email"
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
            autoComplete="new-password"
            placeholder="Create a password"
            hint="Use at least 6 characters."
            required
            minLength={6}
          />
          <Button
            className="w-full"
            type="submit"
            isLoading={isSubmitting}
            loadingLabel="Creating account..."
          >
            Create account
          </Button>
        </form>

        <p className="mt-7 text-sm text-muted">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-medium text-primary underline-offset-4 hover:underline focus-visible:rounded-sm"
          >
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
};

export default Register;