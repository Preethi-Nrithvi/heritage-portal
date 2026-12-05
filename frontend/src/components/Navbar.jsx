import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/sites", label: "Heritage Sites" },
  { to: "/map", label: "Map" },
  { to: "/events", label: "Events" },
  { to: "/phrasebook", label: "Phrasebook" },
  { to: "/quiz", label: "Quiz" },
  { to: "/feedback", label: "Feedback" },
  { to: "/contact", label: "Contact" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate("/login");
  }

  return (
    <nav className="navbar navbar-expand-xxl navbar-dark heritage-navbar">
      <div className="container">
        <Link
          className="navbar-brand fw-bold text-white"
          to="/"
          onClick={() => setMenuOpen(false)}
        >
          Karnataka Heritage Portal
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          aria-controls="mainNavbar"
          aria-expanded={menuOpen}
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="navbar-toggler-icon" />
        </button>

        <div
          className={`collapse navbar-collapse${menuOpen ? " show" : ""}`}
          id="mainNavbar"
        >
          <ul className="navbar-nav ms-auto align-items-xxl-center mb-2 mb-xxl-0">
            {NAV_LINKS.map((item) => (
              <li className="nav-item" key={item.to}>
                <Link
                  className="nav-link text-white"
                  to={item.to}
                  onClick={() => setMenuOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}

            {user?.role === "admin" && (
              <li className="nav-item">
                <Link
                  className="nav-link fw-semibold"
                  style={{ color: "var(--heritage-gold)" }}
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                >
                  Admin
                </Link>
              </li>
            )}

            {user ? (
              <>
                <li className="nav-item">
                  <Link
                    className="nav-link text-white"
                    to="/sites/new"
                    onClick={() => setMenuOpen(false)}
                  >
                    Add Site
                  </Link>
                </li>
                <li className="nav-item">
                  <Link
                    className="nav-link text-white"
                    to="/my-submissions"
                    onClick={() => setMenuOpen(false)}
                  >
                    My Submissions
                  </Link>
                </li>
                <li className="nav-item ms-xxl-2">
                  <span className="nav-link text-white-50">
                    {user.name} ({user.role})
                  </span>
                </li>
                <li className="nav-item ms-xxl-2 mt-2 mt-xxl-0">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-light"
                    onClick={handleLogout}
                  >
                    Logout
                  </button>
                </li>
              </>
            ) : (
              <>
                <li className="nav-item ms-xxl-2">
                  <Link
                    className="nav-link text-white"
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                  >
                    Login
                  </Link>
                </li>
                <li className="nav-item ms-xxl-1 mt-2 mt-xxl-0">
                  <Link
                    className="btn btn-sm"
                    style={{
                      backgroundColor: "var(--heritage-gold)",
                      color: "#3B2A20",
                      fontWeight: 600,
                    }}
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                  >
                    Register
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
