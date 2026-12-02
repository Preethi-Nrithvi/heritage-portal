import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const successMessage = location.state?.message || "";

  function validate() {
    const errors = {};
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (!form.password) {
      errors.password = "Please enter your password.";
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({
        email: form.email.trim(),
        password: form.password,
      });
      const from = location.state?.from;
      const fromPath = from?.pathname
        ? `${from.pathname}${from.search || ""}${from.hash || ""}`
        : "";
      const safeFromPath = fromPath.startsWith("/") ? fromPath : "";
      const fallbackPath = loggedInUser.role === "admin" ? "/admin" : "/";
      navigate(safeFromPath || fallbackPath, { replace: true });
    } catch (err) {
      setServerError(
        err.response?.data?.error ||
          "Login failed. Please check your email and password."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="container py-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-7 col-lg-5">
          <div className="heritage-card p-4 p-md-5">
            <h1 className="heritage-heading h2 mb-2">Welcome Back</h1>
            <p className="mb-4">
              Sign in to the Karnataka Heritage Portal with your registered
              account.
            </p>

            {successMessage && (
              <div className="alert alert-success" role="alert">
                {successMessage}
              </div>
            )}

            {serverError && (
              <div className="alert alert-danger" role="alert">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label fw-semibold">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  className={`form-control heritage-input${
                    fieldErrors.email ? " is-invalid" : ""
                  }`}
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="you@example.com"
                  required
                />
                {fieldErrors.email && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.email}
                  </div>
                )}
              </div>

              <div className="mb-4">
                <label
                  htmlFor="login-password"
                  className="form-label fw-semibold"
                >
                  Password
                </label>
                <input
                  id="login-password"
                  type="password"
                  className={`form-control heritage-input${
                    fieldErrors.password ? " is-invalid" : ""
                  }`}
                  value={form.password}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder="Enter your password"
                  required
                />
                {fieldErrors.password && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.password}
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="btn heritage-btn-primary w-100"
                disabled={submitting}
              >
                {submitting ? "Signing in..." : "Login"}
              </button>
            </form>

            <p className="mt-4 mb-0 text-center">
              New to the portal?{" "}
              <Link to="/register" className="heritage-link">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
