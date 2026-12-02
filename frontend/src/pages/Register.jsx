import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Register() {
  const navigate = useNavigate();
  const { register } = useAuth();

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    if (!form.name.trim()) {
      errors.name = "Please enter your name.";
    }
    if (!EMAIL_REGEX.test(form.email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters long.";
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
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate("/login", {
        state: {
          message: "Registration successful! Please log in with your account.",
        },
      });
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) {
        setFieldErrors(data.errors);
      }
      setServerError(
        data?.error || "Registration failed. Please check your details and try again."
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
            <h1 className="heritage-heading h2 mb-2">Create an Account</h1>
            <p className="mb-4">
              Join the Karnataka Heritage Portal to contribute photos, stories,
              and heritage sites.
            </p>

            {serverError && (
              <div className="alert alert-danger" role="alert">
                {serverError}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="register-name" className="form-label fw-semibold">
                  Full Name
                </label>
                <input
                  id="register-name"
                  type="text"
                  className={`form-control heritage-input${
                    fieldErrors.name ? " is-invalid" : ""
                  }`}
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Enter your name"
                  required
                />
                {fieldErrors.name && (
                  <div className="invalid-feedback d-block">
                    {fieldErrors.name}
                  </div>
                )}
              </div>

              <div className="mb-3">
                <label htmlFor="register-email" className="form-label fw-semibold">
                  Email Address
                </label>
                <input
                  id="register-email"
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
                  htmlFor="register-password"
                  className="form-label fw-semibold"
                >
                  Password
                </label>
                <input
                  id="register-password"
                  type="password"
                  className={`form-control heritage-input${
                    fieldErrors.password ? " is-invalid" : ""
                  }`}
                  value={form.password}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder="At least 8 characters"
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
                {submitting ? "Creating account..." : "Register"}
              </button>
            </form>

            <p className="mt-4 mb-0 text-center">
              Already have an account?{" "}
              <Link to="/login" className="heritage-link">
                Log in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
